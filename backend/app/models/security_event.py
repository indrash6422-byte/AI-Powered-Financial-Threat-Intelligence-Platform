from datetime import datetime, timezone
from sqlalchemy import Column, Integer, String, Text, DateTime
from app.database import Base

class SecurityEvent(Base):
    __tablename__ = "security_events"

    id = Column(Integer, primary_key=True, index=True)
    event_type = Column(String(100), nullable=False, index=True)  # FAILED_LOGIN, RATE_LIMIT_EXCEEDED, RBAC_VIOLATION, SUSPICIOUS_IP
    ip_address = Column(String(50), default="127.0.0.1", nullable=False)
    user_email = Column(String(255), nullable=True)
    severity = Column(String(20), default="MEDIUM", nullable=False)  # LOW, MEDIUM, HIGH, CRITICAL
    details = Column(Text, nullable=True)
    timestamp = Column(DateTime, default=lambda: datetime.now(timezone.utc), nullable=False, index=True)
