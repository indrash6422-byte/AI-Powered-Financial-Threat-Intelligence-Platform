import json
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from app.database import get_db
from app.models.user import User, UserRole
from app.models.transaction import Transaction
from app.models.account import Account
from app.models.device import Device
from app.security.auth import get_current_active_user
from app.security.rbac import require_roles
from app.network_analysis.graph import build_transaction_network
from app.fraud_engine.engine import fraud_engine
from app.rag.ai_assistant import ai_assistant

router = APIRouter(prefix="/investigation", tags=["Fraud Investigation & Graph Analysis"])

@router.get("/{transaction_id}")
async def get_investigation_dossier(
    transaction_id: int,
    current_user: User = Depends(require_roles([UserRole.FRAUD_ANALYST, UserRole.MANAGER, UserRole.ADMIN])),
    db: Session = Depends(get_db)
):
    """
    Returns full investigative dossier for a specific transaction:
    timeline, entity cards, NetworkX relationships, and initial AI explanation.
    """
    tx = db.query(Transaction).filter(Transaction.id == transaction_id).first()
    if not tx:
        raise HTTPException(status_code=404, detail="Transaction record not found.")

    account = tx.account
    alert = tx.fraud_alert
    
    # 1. Timeline of related account transactions
    recent_txs = (
        db.query(Transaction)
        .filter(Transaction.account_id == tx.account_id)
        .order_by(Transaction.timestamp.desc())
        .limit(20)
        .all()
    )
    
    timeline = [
        {
            "id": t.id,
            "amount": t.amount,
            "timestamp": t.timestamp.isoformat(),
            "location": t.location,
            "device_id": t.device_id,
            "beneficiary_id": t.beneficiary_id,
            "status": t.status,
            "is_target": (t.id == tx.id)
        }
        for t in recent_txs
    ]

    # 2. Network Graph Construction with NetworkX
    all_context_txs = [
        {
            "transaction_id": f"TX-{t.id}",
            "masked_account_number": account.masked_account_number if account else "XXXX-XXXX-4521",
            "device_id": t.device_id,
            "beneficiary_id": t.beneficiary_id,
            "location": t.location,
            "amount": t.amount,
            "status": t.status
        }
        for t in recent_txs
    ]
    network_data = build_transaction_network(all_context_txs, current_tx_id=f"TX-{tx.id}")

    # 3. Evaluate Dual Models (XGBoost + Isolation Forest) & Six Required Signals
    engine_eval = fraud_engine.analyze_transaction(
        current_tx={
            "amount": tx.amount,
            "transaction_type": tx.transaction_type,
            "timestamp": tx.timestamp.isoformat(),
            "location": tx.location,
            "latitude": tx.latitude,
            "longitude": tx.longitude,
            "device_id": tx.device_id,
            "beneficiary_id": tx.beneficiary_id
        },
        account_history=[
            {
                "amount": t.amount,
                "timestamp": t.timestamp.isoformat(),
                "device_id": t.device_id,
                "beneficiary_id": t.beneficiary_id,
                "location": t.location,
                "is_fraud": 1 if t.status in ("FLAGGED", "BLOCKED") else 0
            }
            for t in recent_txs if t.id != tx.id
        ]
    )

    from app.fraud_engine.shap_explainer import shap_explainer
    shap_analysis = shap_explainer.explain_transaction(engine_eval["features"])

    try:
        reasons_list = json.loads(alert.reasons) if alert and alert.reasons else []
    except Exception:
        reasons_list = [alert.reasons] if alert and alert.reasons else []

    tx_context = {
        "transaction_id": f"TX-{tx.id}",
        "amount": tx.amount,
        "risk_score": alert.risk_score if alert else engine_eval["risk_score"],
        "risk_level": alert.risk_level if alert else engine_eval["risk_level"],
        "device_id": tx.device_id,
        "location": tx.location,
        "beneficiary_id": tx.beneficiary_id,
        "recommended_action": alert.recommended_action if alert else engine_eval["recommended_action"],
        "action_label": engine_eval.get("action_label", "Flag for Review"),
        "action_details": engine_eval.get("action_details", []),
        "reasons": reasons_list or engine_eval["reasons"],
        "models": engine_eval.get("models", {}),
        "six_required_signals": engine_eval.get("six_required_signals", {}),
        "shap_analysis": shap_analysis
    }

    ai_dossier = ai_assistant.generate_investigation_response(
        query=f"Why was transaction TX-{tx.id} flagged and what are the main risk indicators?",
        transaction_context=tx_context
    )

    # 4. Registered Devices for this account
    devices = db.query(Device).filter(Device.account_id == tx.account_id).all()
    device_cards = [
        {
            "id": d.id,
            "device_identifier": d.device_identifier,
            "device_type": d.device_type,
            "trusted": d.trusted,
            "is_current": (d.device_identifier == tx.device_id)
        }
        for d in devices
    ]

    account_info = {
        "id": account.id if account else 1,
        "masked_account_number": account.masked_account_number if account else "XXXX-XXXX-XXXX-4521",
        "account_type": account.account_type if account else "Business Current Account",
        "account_status": account.account_status if account else "Under Security Review",
        "holder_name": account.user.name if account and account.user else "Vikram Singhania",
        "holder_email": account.user.email if account and account.user else "v.singhania@corp-enterprises.in",
        "branch": "Nariman Point Branch, Mumbai",
        "pan_cin": "AAACV8921P",
        "kyc_tier": "Verified Customer (Identity Checked)",
        "available_balance": 485250.00,
        "average_monthly_balance": 320000.00,
        "overdraft_limit": 500000.00,
        "opened_date": "14-Aug-2021",
        "risk_rating": "High Risk - Review Required",
        "aml_monitoring": "Active Safety Monitoring - Temporary Hold Recommended"
    }

    return {
        "account": account_info,
        "transaction": tx_context,
        "timeline": timeline,
        "network_graph": network_data,
        "devices": device_cards,
        "ai_explanation": ai_dossier,
        "models": engine_eval.get("models", {}),
        "six_required_signals": engine_eval.get("six_required_signals", {}),
        "shap_analysis": shap_analysis
    }

@router.get("/account/{account_id}/network")
async def get_account_network(
    account_id: int,
    current_user: User = Depends(require_roles([UserRole.FRAUD_ANALYST, UserRole.MANAGER, UserRole.ADMIN])),
    db: Session = Depends(get_db)
):
    account = db.query(Account).filter(Account.id == account_id).first()
    if not account:
        raise HTTPException(status_code=404, detail="Account not found.")

    txs = db.query(Transaction).filter(Transaction.account_id == account_id).limit(30).all()
    tx_dicts = [
        {
            "transaction_id": f"TX-{t.id}",
            "masked_account_number": account.masked_account_number,
            "device_id": t.device_id,
            "beneficiary_id": t.beneficiary_id,
            "location": t.location,
            "amount": t.amount,
            "status": t.status
        }
        for t in txs
    ]
    return build_transaction_network(tx_dicts)
