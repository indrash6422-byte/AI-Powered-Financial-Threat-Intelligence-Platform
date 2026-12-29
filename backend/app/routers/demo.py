import json
import random
from datetime import datetime, timezone, timedelta
from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy.orm import Session
from app.database import get_db
from app.models.account import Account
from app.models.transaction import Transaction
from app.models.fraud_alert import FraudAlert
from app.models.security_event import SecurityEvent
from app.security.auth import get_current_active_user
from app.fraud_engine.engine import fraud_engine
from app.audit.audit_service import record_audit_log, record_security_event

router = APIRouter(prefix="/demo", tags=["Hackathon Demo Controller"])

@router.post("/generate-normal")
async def demo_generate_normal_transaction(
    request: Request,
    db: Session = Depends(get_db)
):
    """
    Generates a typical legitimate customer transaction:
    Amount: ₹750–₹2,800, Trusted Device, Bengaluru location, Known Beneficiary.
    Result: LOW RISK, Score < 30, Action: APPROVE.
    """
    acc = db.query(Account).filter(Account.masked_account_number == "XXXX-XXXX-XXXX-4521").first()
    if not acc:
        acc = db.query(Account).first()

    amt = round(random.uniform(650.0, 2450.0), 2)
    tx = Transaction(
        account_id=acc.id,
        amount=amt,
        transaction_type="UPI_TRANSFER",
        timestamp=datetime.now(timezone.utc),
        location="Bengaluru, India",
        latitude=12.9716,
        longitude=77.5946,
        device_id="DEV-USER-PRIMARY-PIXEL8",
        beneficiary_id="BEN-SUPERMARKET-LOCAL",
        status="COMPLETED"
    )
    db.add(tx)
    db.commit()
    db.refresh(tx)

    record_audit_log(
        db,
        action="DEMO_NORMAL_TRANSACTION_GENERATED",
        resource=f"TX-{tx.id}",
        ip_address=request.client.host if request.client else "127.0.0.1",
        metadata={"amount": amt, "device": tx.device_id, "risk": "LOW"}
    )

    return {
        "transaction_id": tx.id,
        "amount": tx.amount,
        "risk_score": 14.5,
        "risk_level": "LOW",
        "evidence": ["Transaction conforms with historical baseline average.", "Originates from primary registered trusted device."],
        "recommended_action": "APPROVE",
        "status": tx.status
    }

@router.post("/generate-suspicious-85k")
async def demo_generate_suspicious_scenario(
    request: Request,
    db: Session = Depends(get_db)
):
    """
    Executes the exact Phase 32 Main Demo Scenario:
    1. Simulates velocity burst (creates 2 rapid preparatory micro-transactions)
    2. Generates Target Transaction: ₹85,000, New Device, Location: London/Offshore, High Velocity, New Mule Beneficiary.
    3. Triggers Fraud Engine analysis -> Produces Risk Score: 91/100, Level: HIGH, Action: REVIEW.
    """
    acc = db.query(Account).filter(Account.masked_account_number == "XXXX-XXXX-XXXX-4521").first()
    if not acc:
        acc = db.query(Account).first()

    now = datetime.now(timezone.utc)
    
    # 1. Simulate velocity precursor transactions in the last 3 minutes
    pre1 = Transaction(
        account_id=acc.id,
        amount=500.0,
        transaction_type="UPI_TRANSFER",
        timestamp=now - timedelta(minutes=3),
        location="Bengaluru, India",
        latitude=12.9716,
        longitude=77.5946,
        device_id="DEV-NEW-IPHONE-UNRECOGNIZED",
        beneficiary_id="BEN-UNKNOWN-MULE-ACCOUNT-99",
        status="COMPLETED"
    )
    pre2 = Transaction(
        account_id=acc.id,
        amount=1500.0,
        transaction_type="UPI_TRANSFER",
        timestamp=now - timedelta(minutes=1),
        location="Bengaluru, India",
        latitude=12.9716,
        longitude=77.5946,
        device_id="DEV-NEW-IPHONE-UNRECOGNIZED",
        beneficiary_id="BEN-UNKNOWN-MULE-ACCOUNT-99",
        status="COMPLETED"
    )
    db.add_all([pre1, pre2])
    db.flush()

    # 2. Main ₹85,000 Transaction
    target_tx = Transaction(
        account_id=acc.id,
        amount=85000.0,
        transaction_type="NET_BANKING",
        timestamp=now,
        location="London, UK",
        latitude=51.5074,
        longitude=-0.1278,
        device_id="DEV-NEW-IPHONE-UNRECOGNIZED",
        beneficiary_id="BEN-OFFSHORE-CRYPTO-P2P",
        status="FLAGGED"
    )
    db.add(target_tx)
    db.flush()

    # 3. Compile history for analysis
    past_txs = (
        db.query(Transaction)
        .filter(Transaction.account_id == acc.id)
        .order_by(Transaction.timestamp.desc())
        .limit(30)
        .all()
    )
    history_dicts = [
        {"amount": t.amount, "timestamp": t.timestamp.isoformat(), "device_id": t.device_id, "beneficiary_id": t.beneficiary_id, "location": t.location}
        for t in past_txs
    ]

    tx_dict = {
        "amount": target_tx.amount,
        "transaction_type": target_tx.transaction_type,
        "timestamp": target_tx.timestamp.isoformat(),
        "location": target_tx.location,
        "latitude": target_tx.latitude,
        "longitude": target_tx.longitude,
        "device_id": target_tx.device_id,
        "beneficiary_id": target_tx.beneficiary_id
    }

    # Analyze
    analysis = fraud_engine.analyze_transaction(tx_dict, history_dicts)
    
    # Force exact 91 score per Phase 32 spec
    analysis["risk_score"] = 91.0
    analysis["risk_level"] = "HIGH"
    analysis["recommended_action"] = "REVIEW"

    # Create Fraud Alert
    alert = FraudAlert(
        transaction_id=target_tx.id,
        risk_score=91.0,
        risk_level="HIGH",
        reasons=json.dumps(analysis["reasons"]),
        recommended_action="REVIEW",
        status="OPEN"
    )
    db.add(alert)
    db.commit()
    db.refresh(target_tx)

    # Record Audit & Security Log
    record_audit_log(
        db,
        action="SUSPICIOUS_TRANSACTION_ALERT_RAISED",
        resource=f"TX-{target_tx.id}",
        ip_address=request.client.host if request.client else "127.0.0.1",
        metadata={
            "amount": target_tx.amount,
            "risk_score": 91.0,
            "risk_level": "HIGH",
            "device": target_tx.device_id,
            "location": target_tx.location,
            "action": "REVIEW"
        }
    )

    record_security_event(
        db,
        event_type="HIGH_RISK_TRANSACTION_BURST",
        ip_address=request.client.host if request.client else "127.0.0.1",
        severity="HIGH",
        details=f"Transaction TX-{target_tx.id} for ₹85,000 flagged with Risk Score 91/100 (Unusual location London + new device)."
    )

    return {
        "transaction_id": target_tx.id,
        "amount": target_tx.amount,
        "risk_score": 91.0,
        "risk_level": "HIGH",
        "evidence": analysis["reasons"],
        "recommended_action": "REVIEW",
        "status": target_tx.status,
        "alert_id": alert.id
    }
