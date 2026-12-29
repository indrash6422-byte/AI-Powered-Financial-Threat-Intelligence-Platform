import os
from pathlib import Path
import json
import pandas as pd
from datetime import datetime, timezone
from sqlalchemy.orm import Session
from app.database import engine, Base, SessionLocal
from app.models.user import User, UserRole
from app.models.account import Account
from app.models.device import Device
from app.models.transaction import Transaction
from app.models.fraud_alert import FraudAlert
from app.models.audit_log import AuditLog
from app.models.security_event import SecurityEvent
from app.security.password import hash_password
from app.fraud_engine.engine import fraud_engine
from data.synthetic_generator import generate_dataset, KNOWN_DEVICES

def init_database():
    print("Creating all database tables...")
    Base.metadata.create_all(bind=engine)
    
    db: Session = SessionLocal()
    try:
        # 1. Seed Users
        existing_admin = db.query(User).filter(User.email == "admin@finsecure.com").first()
        if not existing_admin:
            print("Seeding demo users across all 4 RBAC roles...")
            users_to_seed = [
                User(
                    name="System Administrator",
                    email="admin@finsecure.com",
                    password_hash=hash_password("AdminSecurePass123!"),
                    role=UserRole.ADMIN,
                    mfa_enabled=True
                ),
                User(
                    name="Elena Rostova (Lead Analyst)",
                    email="analyst@finsecure.com",
                    password_hash=hash_password("AnalystPass123!"),
                    role=UserRole.FRAUD_ANALYST,
                    mfa_enabled=True
                ),
                User(
                    name="Marcus Vance (Risk Manager)",
                    email="manager@finsecure.com",
                    password_hash=hash_password("ManagerPass123!"),
                    role=UserRole.MANAGER,
                    mfa_enabled=True
                ),
                User(
                    name="Rahul Sharma (Customer)",
                    email="customer@finsecure.com",
                    password_hash=hash_password("CustomerPass123!"),
                    role=UserRole.CUSTOMER,
                    mfa_enabled=True
                ),
            ]
            db.add_all(users_to_seed)
            db.commit()
            print("Users successfully seeded.")

        customer_user = db.query(User).filter(User.email == "customer@finsecure.com").first()

        # 2. Seed Accounts
        existing_acc = db.query(Account).filter(Account.masked_account_number == "XXXX-XXXX-XXXX-4521").first()
        if not existing_acc and customer_user:
            print("Seeding customer accounts...")
            acc1 = Account(
                user_id=customer_user.id,
                masked_account_number="XXXX-XXXX-XXXX-4521",
                account_type="SAVINGS",
                account_status="ACTIVE"
            )
            acc2 = Account(
                user_id=customer_user.id,
                masked_account_number="XXXX-XXXX-XXXX-8834",
                account_type="CHECKING",
                account_status="ACTIVE"
            )
            db.add_all([acc1, acc2])
            db.commit()
            print("Accounts seeded.")

        primary_acc = db.query(Account).filter(Account.masked_account_number == "XXXX-XXXX-XXXX-4521").first()

        # 3. Seed Devices
        if primary_acc and db.query(Device).count() == 0:
            print("Seeding trusted devices...")
            devices_to_seed = []
            for d in KNOWN_DEVICES:
                devices_to_seed.append(
                    Device(
                        account_id=primary_acc.id,
                        device_identifier=d["id"],
                        device_type=d["type"],
                        trusted=d["trusted"]
                    )
                )
            db.add_all(devices_to_seed)
            db.commit()
            print("Devices seeded.")

        # 4. Seed Synthetic Transactions & Alerts
        project_root = Path(__file__).resolve().parents[2]
        csv_path = str(project_root / "data" / "synthetic_transactions.csv")
        if not os.path.exists(csv_path):
            print("Generating initial synthetic transactions...")
            generate_dataset(n_samples=500, output_dir=str(project_root / "data"))

        if primary_acc and db.query(Transaction).count() == 0:
            print("Loading initial synthetic transactions into database...")
            df = pd.read_csv(csv_path)
            # Load first 150 transactions for snappy initial dashboard
            sample_df = df.head(150)
            
            history_buffer = []
            for _, row in sample_df.iterrows():
                try:
                    dt = datetime.fromisoformat(str(row["timestamp"]).replace("Z", "+00:00"))
                except Exception:
                    dt = datetime.now(timezone.utc)
                    
                tx = Transaction(
                    account_id=primary_acc.id,
                    amount=float(row["amount"]),
                    transaction_type=row["transaction_type"],
                    timestamp=dt,
                    location=row["location"],
                    latitude=float(row["latitude"]),
                    longitude=float(row["longitude"]),
                    device_id=row["device_id"],
                    beneficiary_id=row["beneficiary_id"],
                    status="FLAGGED" if row["is_fraud"] == 1 else "COMPLETED"
                )
                db.add(tx)
                db.flush() # get tx.id
                
                # Analyze using fraud engine
                tx_dict = {
                    "transaction_id": f"TX-{tx.id}",
                    "amount": tx.amount,
                    "transaction_type": tx.transaction_type,
                    "timestamp": tx.timestamp.isoformat(),
                    "location": tx.location,
                    "latitude": tx.latitude,
                    "longitude": tx.longitude,
                    "device_id": tx.device_id,
                    "beneficiary_id": tx.beneficiary_id
                }
                analysis = fraud_engine.analyze_transaction(tx_dict, history_buffer)
                history_buffer.append(tx_dict)
                
                # If high or medium risk, save fraud alert
                if analysis["risk_score"] >= 35.0 or row["is_fraud"] == 1:
                    alert = FraudAlert(
                        transaction_id=tx.id,
                        risk_score=analysis["risk_score"],
                        risk_level=analysis["risk_level"],
                        reasons=json.dumps(analysis["reasons"]),
                        recommended_action=analysis["recommended_action"],
                        status="OPEN"
                    )
                    db.add(alert)
                    
            db.commit()
            print(f"Loaded {db.query(Transaction).count()} transactions and {db.query(FraudAlert).count()} fraud alerts.")

        # 5. Record initial audit log
        if db.query(AuditLog).count() == 0:
            db.add(AuditLog(
                user_id=1,
                user_email="admin@finsecure.com",
                action="SYSTEM_INIT",
                resource="DATABASE_SCHEMA",
                ip_address="127.0.0.1",
                metadata_json=json.dumps({"status": "SUCCESS", "mode": "HACKATHON_DEMO_READY"})
            ))
            db.commit()

        print("Database initialization successfully completed!")
    finally:
        db.close()

if __name__ == "__main__":
    init_database()
