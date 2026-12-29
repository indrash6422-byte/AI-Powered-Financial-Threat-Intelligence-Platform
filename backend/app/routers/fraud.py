import json
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status, Query, Request
from sqlalchemy.orm import Session
from app.database import get_db
from app.models.user import User, UserRole
from app.models.transaction import Transaction
from app.models.fraud_alert import FraudAlert
from app.schemas import FraudAlertOut, AlertStatusUpdate, TransactionCreate
from app.security.auth import get_current_active_user
from app.security.rbac import require_roles
from app.security.rate_limit import check_rate_limit
from app.fraud_engine.engine import fraud_engine
from app.audit.audit_service import record_audit_log

router = APIRouter(tags=["Fraud Detection & Alerts"])

@router.get("/fraud-alerts", response_model=List[FraudAlertOut])
async def list_fraud_alerts(
    risk_level: Optional[str] = Query(None, pattern="^(LOW|MEDIUM|HIGH)$"),
    status_filter: Optional[str] = Query(None, pattern="^(OPEN|UNDER_REVIEW|RESOLVED|DISMISSED)$"),
    limit: int = 50,
    offset: int = 0,
    current_user: User = Depends(require_roles([UserRole.FRAUD_ANALYST, UserRole.MANAGER, UserRole.ADMIN])),
    db: Session = Depends(get_db)
):
    """
    Returns fraud alerts queue. Restricted to Fraud Analysts, Managers, and Admins.
    """
    query = db.query(FraudAlert).join(Transaction)
    if risk_level:
        query = query.filter(FraudAlert.risk_level == risk_level)
    if status_filter:
        query = query.filter(FraudAlert.status == status_filter)
        
    alerts = query.order_by(FraudAlert.created_at.desc()).offset(offset).limit(limit).all()
    
    results = []
    for a in alerts:
        try:
            reasons_list = json.loads(a.reasons) if a.reasons else []
        except Exception:
            reasons_list = [a.reasons] if a.reasons else []
            
        results.append(FraudAlertOut(
            id=a.id,
            transaction_id=a.transaction_id,
            masked_account_number=a.transaction.account.masked_account_number if a.transaction and a.transaction.account else f"XXXX-XXXX-{4500 + a.id}",
            amount=a.transaction.amount if a.transaction else 0.0,
            location=a.transaction.location if a.transaction else "",
            device_id=a.transaction.device_id if a.transaction else "",
            beneficiary_id=a.transaction.beneficiary_id if a.transaction else "",
            risk_score=a.risk_score,
            risk_level=a.risk_level,
            reasons=reasons_list,
            recommended_action=a.recommended_action,
            status=a.status,
            created_at=a.created_at
        ))
    return results

@router.get("/fraud-alerts/{id}", response_model=FraudAlertOut)
async def get_fraud_alert(
    id: int,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db)
):
    alert = db.query(FraudAlert).filter(FraudAlert.id == id).first()
    if not alert:
        raise HTTPException(status_code=404, detail="Fraud alert not found.")

    if current_user.role == UserRole.CUSTOMER:
        user_acc_ids = [acc.id for acc in current_user.accounts]
        if alert.transaction.account_id not in user_acc_ids:
            raise HTTPException(status_code=403, detail="Unauthorized.")

    try:
        reasons_list = json.loads(alert.reasons) if alert.reasons else []
    except Exception:
        reasons_list = [alert.reasons] if alert.reasons else []

    return FraudAlertOut(
        id=alert.id,
        transaction_id=alert.transaction_id,
        amount=alert.transaction.amount if alert.transaction else 0.0,
        location=alert.transaction.location if alert.transaction else "",
        device_id=alert.transaction.device_id if alert.transaction else "",
        beneficiary_id=alert.transaction.beneficiary_id if alert.transaction else "",
        risk_score=alert.risk_score,
        risk_level=alert.risk_level,
        reasons=reasons_list,
        recommended_action=alert.recommended_action,
        status=alert.status,
        created_at=alert.created_at
    )

@router.patch("/fraud-alerts/{id}/status", response_model=FraudAlertOut)
async def update_alert_status(
    id: int,
    payload: AlertStatusUpdate,
    request: Request,
    current_user: User = Depends(require_roles([UserRole.FRAUD_ANALYST, UserRole.MANAGER, UserRole.ADMIN])),
    db: Session = Depends(get_db)
):
    alert = db.query(FraudAlert).filter(FraudAlert.id == id).first()
    if not alert:
        raise HTTPException(status_code=404, detail="Fraud alert not found.")

    old_status = alert.status
    alert.status = payload.status
    db.commit()
    db.refresh(alert)

    record_audit_log(
        db,
        action="ALERT_STATUS_UPDATE",
        resource=f"ALERT-{alert.id}",
        user_id=current_user.id,
        user_email=current_user.email,
        ip_address=request.client.host if request.client else "127.0.0.1",
        metadata={"old_status": old_status, "new_status": alert.status}
    )

    try:
        reasons_list = json.loads(alert.reasons) if alert.reasons else []
    except Exception:
        reasons_list = [alert.reasons] if alert.reasons else []

    return FraudAlertOut(
        id=alert.id,
        transaction_id=alert.transaction_id,
        amount=alert.transaction.amount if alert.transaction else 0.0,
        location=alert.transaction.location if alert.transaction else "",
        device_id=alert.transaction.device_id if alert.transaction else "",
        beneficiary_id=alert.transaction.beneficiary_id if alert.transaction else "",
        risk_score=alert.risk_score,
        risk_level=alert.risk_level,
        reasons=reasons_list,
        recommended_action=alert.recommended_action,
        status=alert.status,
        created_at=alert.created_at
    )

@router.post("/fraud/analyze")
async def analyze_adhoc_transaction(
    payload: TransactionCreate,
    request: Request,
    current_user: User = Depends(require_roles([UserRole.FRAUD_ANALYST, UserRole.MANAGER, UserRole.ADMIN])),
    db: Session = Depends(get_db)
):
    await check_rate_limit(request)
    # Fetch account history
    past_txs = (
        db.query(Transaction)
        .filter(Transaction.account_id == payload.account_id)
        .order_by(Transaction.timestamp.desc())
        .limit(40)
        .all()
    )
    history_dicts = [
        {"amount": t.amount, "timestamp": t.timestamp.isoformat(), "device_id": t.device_id, "beneficiary_id": t.beneficiary_id, "location": t.location}
        for t in past_txs
    ]
    current_dict = {
        "amount": payload.amount,
        "transaction_type": payload.transaction_type,
        "location": payload.location,
        "latitude": payload.latitude,
        "longitude": payload.longitude,
        "device_id": payload.device_id,
        "beneficiary_id": payload.beneficiary_id
    }
    analysis = fraud_engine.analyze_transaction(current_dict, history_dicts)
    return analysis
