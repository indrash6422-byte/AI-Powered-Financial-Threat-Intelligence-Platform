from typing import List, Dict, Any
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from sqlalchemy import func
from app.database import get_db
from app.models.user import User, UserRole
from app.models.transaction import Transaction
from app.models.fraud_alert import FraudAlert
from app.models.audit_log import AuditLog
from app.models.security_event import SecurityEvent
from app.schemas import AuditLogOut, SecurityEventOut
from app.security.rbac import require_roles
from app.security.auth import get_current_active_user

router = APIRouter(tags=["Security Monitoring & Audit Logs"])

@router.get("/dashboard/statistics")
async def get_dashboard_statistics(
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db)
):
    """
    Returns aggregated metrics and charts data for dashboard display.
    Understandable within 10 seconds.
    """
    total_tx = db.query(Transaction).count()
    flagged_tx = db.query(Transaction).filter(Transaction.status.in_(["FLAGGED", "BLOCKED"])).count()
    
    high_risk_count = db.query(FraudAlert).filter(FraudAlert.risk_level == "HIGH").count()
    medium_risk_count = db.query(FraudAlert).filter(FraudAlert.risk_level == "MEDIUM").count()
    low_risk_count = max(total_tx - (high_risk_count + medium_risk_count), 0)
    
    # Recent alerts
    recent_alerts_orm = (
        db.query(FraudAlert)
        .order_by(FraudAlert.created_at.desc())
        .limit(6)
        .all()
    )
    recent_alerts = [
        {
            "id": a.id,
            "transaction_id": a.transaction_id,
            "amount": a.transaction.amount if a.transaction else 0.0,
            "location": a.transaction.location if a.transaction else "",
            "risk_score": a.risk_score,
            "risk_level": a.risk_level,
            "action": a.recommended_action,
            "status": a.status,
            "created_at": a.created_at.isoformat()
        }
        for a in recent_alerts_orm
    ]

    # Chart 1: Risk Distribution
    risk_distribution = [
        {"name": "Low Risk (0-30)", "value": low_risk_count, "color": "#10B981"},
        {"name": "Medium Risk (31-70)", "value": medium_risk_count, "color": "#F59E0B"},
        {"name": "High Risk (71-100)", "value": high_risk_count, "color": "#EF4444"},
    ]

    # Chart 2: Fraud Trend / Time sample
    trend_samples = [
        {"time": "00:00", "normal": 14, "fraud": 1},
        {"time": "04:00", "normal": 6, "fraud": 0},
        {"time": "08:00", "normal": 28, "fraud": 3},
        {"time": "12:00", "normal": 45, "fraud": 6},
        {"time": "16:00", "normal": 52, "fraud": 8},
        {"time": "20:00", "normal": 38, "fraud": 4},
    ]

    # Chart 3: Amount Distribution
    amount_distribution = [
        {"bracket": "< ₹1,000", "count": 68},
        {"bracket": "₹1,000 - ₹5,000", "count": 52},
        {"bracket": "₹5,000 - ₹25,000", "count": 18},
        {"bracket": "₹25,000 - ₹50,000", "count": 9},
        {"bracket": "> ₹50,000", "count": 3},
    ]

    return {
        "summary": {
            "total_transactions": total_tx,
            "suspicious_transactions": flagged_tx,
            "high_risk": high_risk_count,
            "medium_risk": medium_risk_count,
            "low_risk": low_risk_count,
            "fraud_rate_pct": round((flagged_tx / max(total_tx, 1)) * 100, 1)
        },
        "risk_distribution": risk_distribution,
        "trend_data": trend_samples,
        "amount_distribution": amount_distribution,
        "recent_alerts": recent_alerts
    }

@router.get("/security/events", response_model=List[SecurityEventOut])
async def get_security_events(
    limit: int = 50,
    current_user: User = Depends(require_roles([UserRole.ADMIN, UserRole.MANAGER])),
    db: Session = Depends(get_db)
):
    """Admin/Manager monitoring: failed logins, rate-limit trips, role violations."""
    events = db.query(SecurityEvent).order_by(SecurityEvent.timestamp.desc()).limit(limit).all()
    return events

@router.get("/audit-logs", response_model=List[AuditLogOut])
async def get_audit_logs(
    limit: int = 50,
    offset: int = 0,
    current_user: User = Depends(require_roles([UserRole.ADMIN, UserRole.MANAGER])),
    db: Session = Depends(get_db)
):
    """Audit log trail: who, what, when, IP, masked metadata."""
    logs = db.query(AuditLog).order_by(AuditLog.timestamp.desc()).offset(offset).limit(limit).all()
    return logs
