import json
from typing import List, Optional
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, status, Request
from sqlalchemy.orm import Session
from app.database import get_db
from app.models.user import User, UserRole
from app.models.account import Account
from app.models.transaction import Transaction
from app.models.fraud_alert import FraudAlert
from app.schemas import TransactionCreate, TransactionOut
from app.security.auth import get_current_active_user
from app.security.rate_limit import check_rate_limit
from app.fraud_engine.engine import fraud_engine
from app.audit.audit_service import record_audit_log
from app.utils.masking import mask_account_number

router = APIRouter(prefix="/transactions", tags=["Financial Transactions"])

@router.get("", response_model=List[TransactionOut])
async def list_transactions(
    limit: int = 50,
    offset: int = 0,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db)
):
    """
    Returns transactions list.
    RBAC enforcement: CUSTOMER users see only their own transactions.
    Analysts, Managers, and Admins can view all transactions.
    """
    query = db.query(Transaction)
    
    if current_user.role == UserRole.CUSTOMER:
        user_account_ids = [acc.id for acc in current_user.accounts]
        query = query.filter(Transaction.account_id.in_(user_account_ids))
        
    transactions = query.order_by(Transaction.timestamp.desc()).offset(offset).limit(limit).all()
    
    results = []
    for tx in transactions:
        acc_masked = tx.account.masked_account_number if tx.account else "XXXX-XXXX-4521"
        alert = tx.fraud_alert
        results.append(TransactionOut(
            id=tx.id,
            account_id=tx.account_id,
            masked_account_number=acc_masked,
            amount=tx.amount,
            transaction_type=tx.transaction_type,
            timestamp=tx.timestamp,
            location=tx.location,
            latitude=tx.latitude,
            longitude=tx.longitude,
            device_id=tx.device_id,
            beneficiary_id=tx.beneficiary_id,
            status=tx.status,
            risk_score=alert.risk_score if alert else 12.0,
            risk_level=alert.risk_level if alert else "LOW"
        ))
    return results

import random
from pydantic import BaseModel, Field

SIM_NORMAL_LOCATIONS = [
    {"name": "Bengaluru, India", "lat": 12.9716, "lon": 77.5946},
    {"name": "Mumbai, India", "lat": 19.0760, "lon": 72.8777},
    {"name": "Delhi, India", "lat": 28.6139, "lon": 77.2090},
    {"name": "Hyderabad, India", "lat": 17.3850, "lon": 78.4867},
    {"name": "Pune, India", "lat": 18.5204, "lon": 73.8567},
    {"name": "Chennai, India", "lat": 13.0827, "lon": 80.2707},
]

SIM_FRAUD_LOCATIONS = [
    {"name": "Lagos, Nigeria", "lat": 6.5244, "lon": 3.3792},
    {"name": "Moscow, Russia", "lat": 55.7558, "lon": 37.6173},
    {"name": "London, UK", "lat": 51.5074, "lon": -0.1278},
    {"name": "Singapore", "lat": 1.3521, "lon": 103.8198},
    {"name": "Bucharest, Romania", "lat": 44.4268, "lon": 26.1025},
]

SIM_NORMAL_DEVICES = [
    "DEV-USER-PRIMARY-PIXEL8",
    "DEV-USER-LAPTOP-MACBOOK",
    "DEV-USER-WORK-WIN11",
    "DEV-USER-IPAD-AIR"
]

SIM_FRAUD_DEVICES = [
    "DEV-ROGUE-EMULATOR-881",
    "DEV-UNKNOWN-TOR-BROWSER",
    "DEV-NEW-IPHONE-UNRECOGNIZED",
    "DEV-ROOTED-DEVICE-X99"
]

SIM_NORMAL_BENEFICIARIES = [
    "BEN-SUPERMARKET-LOCAL",
    "BEN-SALARY-CREDIT",
    "BEN-UTILITY-POWER-CO",
    "BEN-FAMILY-MEMBER",
    "BEN-SWIGGY-ONLINE",
    "BEN-AMAZON-PAY",
    "BEN-METRO-CARD-RECHARGE"
]

SIM_FRAUD_BENEFICIARIES = [
    "BEN-UNKNOWN-MULE-ACCOUNT-99",
    "BEN-OFFSHORE-CRYPTO-P2P",
    "BEN-HIGH-RISK-WALLET-404",
    "BEN-UNREGISTERED-OVERSEAS"
]

SIM_TYPES = ["UPI_TRANSFER", "CARD_PAYMENT", "NET_BANKING", "ATM_WITHDRAWAL"]

class SimulateTransactionRequest(BaseModel):
    force_fraud: Optional[bool] = False
    amount: Optional[float] = None
    location: Optional[str] = None
    transaction_type: Optional[str] = None

def _execute_and_persist_transaction(
    db: Session,
    account: Account,
    tx_dict: dict,
    current_user: User,
    client_ip: str
) -> TransactionOut:
    # 1. Fetch rolling history of account for contextual feature engineering
    past_txs = (
        db.query(Transaction)
        .filter(Transaction.account_id == account.id)
        .order_by(Transaction.timestamp.desc())
        .limit(40)
        .all()
    )
    
    history_dicts = [
        {
            "amount": t.amount,
            "timestamp": t.timestamp.isoformat(),
            "device_id": t.device_id,
            "beneficiary_id": t.beneficiary_id,
            "location": t.location,
            "is_fraud": 1 if t.status in ("FLAGGED", "BLOCKED") else 0
        }
        for t in past_txs
    ]

    # 2. Build current transaction telemetry
    tx_time = datetime.now(timezone.utc)
    current_tx_dict = {
        "amount": tx_dict["amount"],
        "transaction_type": tx_dict.get("transaction_type", "UPI_TRANSFER"),
        "timestamp": tx_time.isoformat(),
        "location": tx_dict.get("location", "Bengaluru, India"),
        "latitude": tx_dict.get("latitude", 12.9716),
        "longitude": tx_dict.get("longitude", 77.5946),
        "device_id": tx_dict.get("device_id", "DEV-USER-PRIMARY-PIXEL8"),
        "beneficiary_id": tx_dict.get("beneficiary_id", "BEN-SUPERMARKET-LOCAL")
    }

    # 3. Real-Time Fraud Analysis
    analysis = fraud_engine.analyze_transaction(current_tx_dict, history_dicts)
    risk_score = analysis["risk_score"]
    risk_level = analysis["risk_level"]
    reasons = analysis["reasons"]
    action = analysis["recommended_action"]

    tx_status = "FLAGGED" if risk_level in ("MEDIUM", "HIGH") else "COMPLETED"
    if action == "BLOCK":
        tx_status = "BLOCKED"

    # 4. Persist Transaction
    new_tx = Transaction(
        account_id=account.id,
        amount=current_tx_dict["amount"],
        transaction_type=current_tx_dict["transaction_type"],
        timestamp=tx_time,
        location=current_tx_dict["location"],
        latitude=current_tx_dict["latitude"],
        longitude=current_tx_dict["longitude"],
        device_id=current_tx_dict["device_id"],
        beneficiary_id=current_tx_dict["beneficiary_id"],
        status=tx_status
    )
    db.add(new_tx)
    db.flush()

    # 5. Persist Fraud Alert if Medium or High risk
    if risk_level in ("MEDIUM", "HIGH"):
        alert = FraudAlert(
            transaction_id=new_tx.id,
            risk_score=risk_score,
            risk_level=risk_level,
            reasons=json.dumps(reasons),
            recommended_action=action,
            status="OPEN"
        )
        db.add(alert)

    db.commit()
    db.refresh(new_tx)

    # 6. Record Audit Log
    record_audit_log(
        db,
        action="TRANSACTION_PROCESSED",
        resource=f"TX-{new_tx.id}",
        user_id=current_user.id,
        user_email=current_user.email,
        ip_address=client_ip,
        metadata={
            "amount": new_tx.amount,
            "risk_score": risk_score,
            "risk_level": risk_level,
            "action": action,
            "account": mask_account_number(account.masked_account_number)
        }
    )

    return TransactionOut(
        id=new_tx.id,
        account_id=new_tx.account_id,
        masked_account_number=account.masked_account_number,
        amount=new_tx.amount,
        transaction_type=new_tx.transaction_type,
        timestamp=new_tx.timestamp,
        location=new_tx.location,
        latitude=new_tx.latitude,
        longitude=new_tx.longitude,
        device_id=new_tx.device_id,
        beneficiary_id=new_tx.beneficiary_id,
        status=new_tx.status,
        risk_score=risk_score,
        risk_level=risk_level
    )

@router.post("", response_model=TransactionOut, status_code=status.HTTP_201_CREATED)
async def create_transaction(
    payload: TransactionCreate,
    request: Request,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db)
):
    """
    Creates and processes a new financial transaction in real time.
    """
    await check_rate_limit(request)
    client_ip = request.client.host if request.client else "127.0.0.1"

    # Enforce customer can only initiate on their own account
    if current_user.role == UserRole.CUSTOMER:
        account_ids = [acc.id for acc in current_user.accounts]
        if payload.account_id not in account_ids:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You are not authorized to initiate transactions on this account."
            )

    account = db.query(Account).filter(Account.id == payload.account_id).first()
    if not account:
        raise HTTPException(status_code=404, detail="Target account does not exist.")

    return _execute_and_persist_transaction(
        db=db,
        account=account,
        tx_dict=payload.model_dump(),
        current_user=current_user,
        client_ip=client_ip
    )

@router.post("/simulate", response_model=TransactionOut, status_code=status.HTTP_201_CREATED)
async def simulate_transaction(
    request: Request,
    payload: Optional[SimulateTransactionRequest] = None,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db)
):
    """
    Dynamically generates a realistic simulated transaction in real-time,
    evaluates it through the Fraud Engine, and persists it to the live stream.
    Supports force_fraud for instant anomalous threat injection.
    """
    account = db.query(Account).filter(Account.masked_account_number == "XXXX-XXXX-XXXX-4521").first()
    if not account:
        account = db.query(Account).first()
    if not account:
        raise HTTPException(status_code=404, detail="No customer account available for streaming.")

    client_ip = request.client.host if (request and request.client) else "127.0.0.1"
    req = payload or SimulateTransactionRequest()

    is_fraud = req.force_fraud if req.force_fraud is not None else (random.random() < 0.15)

    if is_fraud:
        amount = req.amount or round(random.uniform(48000.0, 98500.0), 2)
        loc_meta = random.choice(SIM_FRAUD_LOCATIONS)
        location = req.location or loc_meta["name"]
        lat = loc_meta["lat"]
        lon = loc_meta["lon"]
        device = random.choice(SIM_FRAUD_DEVICES)
        beneficiary = random.choice(SIM_FRAUD_BENEFICIARIES)
        tx_type = req.transaction_type or random.choice(["UPI_TRANSFER", "NET_BANKING"])
    else:
        amount = req.amount or round(random.uniform(120.0, 8900.0), 2)
        loc_meta = random.choice(SIM_NORMAL_LOCATIONS)
        location = req.location or loc_meta["name"]
        lat = loc_meta["lat"]
        lon = loc_meta["lon"]
        device = random.choice(SIM_NORMAL_DEVICES)
        beneficiary = random.choice(SIM_NORMAL_BENEFICIARIES)
        tx_type = req.transaction_type or random.choice(SIM_TYPES)

    tx_data = {
        "amount": amount,
        "transaction_type": tx_type,
        "location": location,
        "latitude": lat,
        "longitude": lon,
        "device_id": device,
        "beneficiary_id": beneficiary
    }

    return _execute_and_persist_transaction(
        db=db,
        account=account,
        tx_dict=tx_data,
        current_user=current_user,
        client_ip=client_ip
    )

@router.post("/simulate-batch", response_model=List[TransactionOut], status_code=status.HTTP_201_CREATED)
async def simulate_batch_transactions(
    request: Request,
    count: int = 5,
    attack_type: Optional[str] = "velocity",
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db)
):
    """
    Simulates a rapid burst of transactions (e.g. high-frequency velocity spike attack),
    evaluating each sequentially against accumulated state.
    """
    account = db.query(Account).filter(Account.masked_account_number == "XXXX-XXXX-XXXX-4521").first()
    if not account:
        account = db.query(Account).first()
    if not account:
        raise HTTPException(status_code=404, detail="No customer account available for streaming.")

    client_ip = request.client.host if (request and request.client) else "127.0.0.1"
    results = []

    mule_beneficiary = random.choice(SIM_FRAUD_BENEFICIARIES)
    unrecognized_device = random.choice(SIM_FRAUD_DEVICES)
    loc_meta = random.choice(SIM_FRAUD_LOCATIONS)

    for i in range(max(1, min(count, 10))):
        amount = round(random.uniform(15000.0, 45000.0), 2)
        tx_data = {
            "amount": amount,
            "transaction_type": "UPI_TRANSFER",
            "location": loc_meta["name"],
            "latitude": loc_meta["lat"],
            "longitude": loc_meta["lon"],
            "device_id": unrecognized_device,
            "beneficiary_id": mule_beneficiary
        }
        res = _execute_and_persist_transaction(
            db=db,
            account=account,
            tx_dict=tx_data,
            current_user=current_user,
            client_ip=client_ip
        )
        results.append(res)

    return results

@router.get("/{id}", response_model=TransactionOut)
async def get_transaction(
    id: int,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db)
):
    tx = db.query(Transaction).filter(Transaction.id == id).first()
    if not tx:
        raise HTTPException(status_code=404, detail="Transaction not found.")

    if current_user.role == UserRole.CUSTOMER:
        user_acc_ids = [acc.id for acc in current_user.accounts]
        if tx.account_id not in user_acc_ids:
            raise HTTPException(status_code=403, detail="Unauthorized to access this transaction record.")

    alert = tx.fraud_alert
    return TransactionOut(
        id=tx.id,
        account_id=tx.account_id,
        masked_account_number=tx.account.masked_account_number if tx.account else "XXXX-XXXX-4521",
        amount=tx.amount,
        transaction_type=tx.transaction_type,
        timestamp=tx.timestamp,
        location=tx.location,
        latitude=tx.latitude,
        longitude=tx.longitude,
        device_id=tx.device_id,
        beneficiary_id=tx.beneficiary_id,
        status=tx.status,
        risk_score=alert.risk_score if alert else 12.0,
        risk_level=alert.risk_level if alert else "LOW"
    )
