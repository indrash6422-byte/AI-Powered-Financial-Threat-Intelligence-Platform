from datetime import datetime, timezone
from sqlalchemy import Column, Integer, String, Float, DateTime, ForeignKey
from sqlalchemy.orm import relationship
from app.database import Base

class Transaction(Base):
    __tablename__ = "transactions"

    id = Column(Integer, primary_key=True, index=True)
    account_id = Column(Integer, ForeignKey("accounts.id"), nullable=False, index=True)
    amount = Column(Float, nullable=False)
    transaction_type = Column(String(50), default="UPI_TRANSFER", nullable=False)
    timestamp = Column(DateTime, default=lambda: datetime.now(timezone.utc), nullable=False, index=True)
    location = Column(String(120), default="Bengaluru, India", nullable=False)
    latitude = Column(Float, nullable=True)
    longitude = Column(Float, nullable=True)
    device_id = Column(String(100), nullable=False)
    beneficiary_id = Column(String(100), nullable=False)
    status = Column(String(50), default="COMPLETED", nullable=False)

    account = relationship("Account", back_populates="transactions")
    fraud_alert = relationship("FraudAlert", back_populates="transaction", uselist=False, cascade="all, delete-orphan")
