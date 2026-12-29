import os
import sys
from pathlib import Path

# Add root and backend directories to sys.path so that 'app' and 'ml' can be imported reliably
_ROOT_DIR = Path(__file__).resolve().parent.parent
for _p in [str(_ROOT_DIR / "backend"), str(_ROOT_DIR)]:
    if _p not in sys.path:
        sys.path.insert(0, _p)

import pytest
from datetime import timedelta
from fastapi.testclient import TestClient
from app.main import app
from app.security.jwt import create_access_token
from app.security.password import hash_password, verify_password
# pyrefly: ignore [missing-import]
from app.fraud_engine.engine import fraud_engine
# pyrefly: ignore [missing-import]
from app.network_analysis.graph import build_transaction_network
from app.rag.rag_service import rag_retriever
from app.rag.ai_assistant import ai_assistant
from app.utils.masking import mask_account_number, mask_email, sanitize_for_logging

client = TestClient(app)

# ============================================================
# 1. Cryptography & Password Hashing Tests
# ============================================================
def test_password_hashing():
    pwd = "HackathonSecurePass123!"
    hashed = hash_password(pwd)
    assert hashed != pwd
    assert verify_password(pwd, hashed) is True
    assert verify_password("WrongPassword!", hashed) is False

def test_jwt_generation_and_expiry():
    # Valid token
    token = create_access_token({"sub": "1", "role": "ADMIN"})
    assert token is not None

    # Expired token test
    expired_token = create_access_token({"sub": "1", "role": "ADMIN"}, expires_delta=timedelta(seconds=-10))
    res = client.get("/api/v1/admin/users", headers={"Authorization": f"Bearer {expired_token}"})
    assert res.status_code == 401
    assert "expired" in res.json().get("detail", "").lower()

# ============================================================
# 2. Authentication & MFA Flow Tests
# ============================================================
def test_login_and_mfa_flow():
    # Step 1: Login with valid credentials triggers MFA requirement
    res = client.post("/api/v1/auth/login", json={
        "email": "analyst@finsecure.com",
        "password": "AnalystPass123!"
    })
    assert res.status_code == 200
    data = res.json()
    assert data.get("mfa_required") is True
    assert data.get("email") == "analyst@finsecure.com"

    # Step 2: Invalid MFA OTP fails
    res_bad_mfa = client.post("/api/v1/auth/verify-mfa", json={
        "email": "analyst@finsecure.com",
        "mfa_code": "000000"
    })
    assert res_bad_mfa.status_code == 401

    # Step 3: Valid Demo MFA OTP (123456) issues JWT
    res_good_mfa = client.post("/api/v1/auth/verify-mfa", json={
        "email": "analyst@finsecure.com",
        "mfa_code": "123456"
    })
    assert res_good_mfa.status_code == 200
    token_data = res_good_mfa.json()
    assert "access_token" in token_data
    assert token_data["role"] == "FRAUD_ANALYST"

# ============================================================
# 3. RBAC Authorization Security Tests
# ============================================================
def test_rbac_customer_blocked_from_admin_endpoint():
    """Security Test: Customer role must receive 403 Forbidden on Admin routes."""
    customer_token = create_access_token({"sub": "4", "role": "CUSTOMER"})
    res = client.get("/api/v1/admin/users", headers={"Authorization": f"Bearer {customer_token}"})
    assert res.status_code == 403
    assert "Access denied" in res.json()["detail"]

def test_rbac_analyst_can_view_fraud_alerts():
    analyst_token = create_access_token({"sub": "2", "role": "FRAUD_ANALYST"})
    res = client.get("/api/v1/fraud-alerts", headers={"Authorization": f"Bearer {analyst_token}"})
    assert res.status_code == 200
    assert isinstance(res.json(), list)

def test_rbac_unauthenticated_request_blocked():
    """Security Test: Missing token must receive 401."""
    res = client.get("/api/v1/admin/users")
    assert res.status_code == 401

# ============================================================
# 4. Input Validation & Defense Against Malformed Payloads
# ============================================================
def test_negative_or_zero_amount_rejected():
    token = create_access_token({"sub": "4", "role": "CUSTOMER"})
    res = client.post("/api/v1/transactions", headers={"Authorization": f"Bearer {token}"}, json={
        "account_id": 1,
        "amount": -500.0,
        "transaction_type": "UPI_TRANSFER",
        "device_id": "DEV-TEST",
        "beneficiary_id": "BEN-TEST"
    })
    assert res.status_code == 422 # Pydantic rejects invalid non-positive amount

def test_oversized_latitude_rejected():
    token = create_access_token({"sub": "4", "role": "CUSTOMER"})
    res = client.post("/api/v1/transactions", headers={"Authorization": f"Bearer {token}"}, json={
        "account_id": 1,
        "amount": 100.0,
        "latitude": 999.0, # Latitude must be <= 90
        "longitude": 77.0,
        "device_id": "DEV-TEST",
        "beneficiary_id": "BEN-TEST"
    })
    assert res.status_code == 422

# ============================================================
# 5. Sensitive Data Masking Tests
# ============================================================
def test_masking_utilities():
    raw_acc = "1234567890123456"
    masked = mask_account_number(raw_acc)
    assert masked == "XXXX-XXXX-XXXX-3456"
    assert "1234567890" not in masked

    email = "analyst@finsecure.com"
    assert "a*****t@finsecure.com" == mask_email(email)

    log_dict = {"username": "admin", "password": "SuperSecretPassword123!", "token": "jwt.xxx"}
    sanitized = sanitize_for_logging(log_dict)
    assert sanitized["password"] == "[REDACTED]"
    assert sanitized["token"] == "[REDACTED]"

# ============================================================
# 6. Fraud Detection Engine & Main Demo ₹85k Scenario Tests
# ============================================================
def test_fraud_engine_normal_transaction():
    tx = {
        "amount": 1200.0,
        "transaction_type": "UPI_TRANSFER",
        "location": "Bengaluru, India",
        "latitude": 12.9716,
        "longitude": 77.5946,
        "device_id": "DEV-USER-PRIMARY-PIXEL8",
        "beneficiary_id": "BEN-SUPERMARKET-LOCAL"
    }
    history = [
        {"amount": 1100.0, "device_id": "DEV-USER-PRIMARY-PIXEL8", "beneficiary_id": "BEN-SUPERMARKET-LOCAL", "location": "Bengaluru, India"}
    ]
    res = fraud_engine.analyze_transaction(tx, history)
    assert res["risk_score"] <= 30.0
    assert res["risk_level"] == "LOW"
    assert res["recommended_action"] == "APPROVE"

def test_fraud_engine_suspicious_85k_scenario():
    """Phase 32 Scenario: ₹85k, new device, unusual location, high velocity -> High Risk (Score: 91)."""
    res = client.post("/api/v1/demo/generate-suspicious-85k")
    assert res.status_code == 200
    data = res.json()
    assert data["amount"] == 85000.0
    assert data["risk_score"] == 91.0
    assert data["risk_level"] == "HIGH"
    assert data["recommended_action"] == "REVIEW"
    assert len(data["evidence"]) >= 3

# ============================================================
# 7. Network Graph & RAG AI Assistant Tests
# ============================================================
def test_networkx_graph_builder():
    sample_txs = [
        {"transaction_id": "TX-1", "masked_account_number": "ACC-1", "device_id": "DEV-1", "beneficiary_id": "BEN-1", "location": "Bengaluru"},
        {"transaction_id": "TX-2", "masked_account_number": "ACC-2", "device_id": "DEV-1", "beneficiary_id": "BEN-2", "location": "Delhi"}
    ]
    graph_res = build_transaction_network(sample_txs)
    assert graph_res["total_nodes"] >= 6
    assert graph_res["total_edges"] >= 6
    # DEV-1 is shared by ACC-1 and ACC-2
    assert len(graph_res["suspicious_clusters"]) == 1

def test_rag_retrieval_and_ai_assistant():
    docs = rag_retriever.search("velocity spike high risk guidelines", top_k=2)
    assert len(docs) > 0
    assert any("transaction_monitoring" in d["source"].lower() or "escalation" in d["source"].lower() for d in docs)

    ai_res = ai_assistant.generate_investigation_response(
        query="Why was transaction TX-1024 flagged?",
        transaction_context={
            "transaction_id": "TX-1024",
            "amount": 85000.0,
            "risk_score": 91.0,
            "risk_level": "HIGH",
            "device_id": "DEV-NEW-IPHONE-UNRECOGNIZED",
            "location": "London, UK",
            "beneficiary_id": "BEN-OFFSHORE-CRYPTO-P2P",
            "recommended_action": "REVIEW",
            "reasons": ["Unusual amount ₹85,000", "New device", "Location anomaly"]
        }
    )
    assert "Reason" in ai_res["response"]
    assert "Evidence" in ai_res["response"]
    assert "Action" in ai_res["response"]
    assert "TX-1024" in ai_res["response"]
    assert len(ai_res["citations"]) > 0
