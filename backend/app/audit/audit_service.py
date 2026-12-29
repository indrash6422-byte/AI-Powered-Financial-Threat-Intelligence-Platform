import json
import logging
from datetime import datetime, timezone
from typing import Optional, Dict, Any
from sqlalchemy.orm import Session
from app.models.audit_log import AuditLog
from app.models.security_event import SecurityEvent
from app.utils.masking import sanitize_for_logging

logger = logging.getLogger("fraud_engine.audit")

def record_audit_log(
    db: Session,
    action: str,
    resource: str,
    user_id: Optional[int] = None,
    user_email: Optional[str] = None,
    ip_address: str = "127.0.0.1",
    metadata: Optional[Dict[str, Any]] = None
) -> AuditLog:
    """Record an immutable audit log entry with masked metadata."""
    safe_metadata = sanitize_for_logging(metadata or {})
    try:
        log_entry = AuditLog(
            user_id=user_id,
            user_email=user_email,
            action=action,
            resource=resource,
            ip_address=ip_address,
            timestamp=datetime.now(timezone.utc),
            metadata_json=json.dumps(safe_metadata)
        )
        db.add(log_entry)
        db.commit()
        db.refresh(log_entry)
        logger.info(f"AUDIT: [{action}] by user={user_email or 'anonymous'} on {resource}")
        return log_entry
    except Exception as e:
        db.rollback()
        logger.error(f"Failed to record audit log: {e}")
        return None

def record_security_event(
    db: Session,
    event_type: str,
    ip_address: str = "127.0.0.1",
    user_email: Optional[str] = None,
    severity: str = "MEDIUM",
    details: Optional[str] = None
) -> SecurityEvent:
    """Record a security event (e.g. failed login, rate limit breach, unauthorized access attempt)."""
    try:
        event = SecurityEvent(
            event_type=event_type,
            ip_address=ip_address,
            user_email=user_email,
            severity=severity,
            details=details,
            timestamp=datetime.now(timezone.utc)
        )
        db.add(event)
        db.commit()
        db.refresh(event)
        logger.warning(f"SECURITY ALERT [{severity}]: {event_type} from IP {ip_address} (User: {user_email})")
        return event
    except Exception as e:
        db.rollback()
        logger.error(f"Failed to record security event: {e}")
        return None
