"""
============================================================
SYNTHETIC DATA GENERATOR — HACKATHON DEMO
FC-05 Real-Time Financial Fraud Detection Engine
============================================================
WARNING: ALL DATA IS SYNTHETIC FOR PROTOTYPE PURPOSES ONLY.
DO NOT CONNECT TO REAL FINANCIAL GATEWAYS OR ACCOUNTS.
"""

import os
from pathlib import Path
import random
import json
import pandas as pd
from datetime import datetime, timedelta, timezone

# Fix random seed for reproducible hackathon demonstration
random.seed(42)

LOCATIONS = [
    {"name": "Bengaluru, India", "lat": 12.9716, "lon": 77.5946, "is_home": True},
    {"name": "Mumbai, India", "lat": 19.0760, "lon": 72.8777, "is_home": False},
    {"name": "Delhi, India", "lat": 28.6139, "lon": 77.2090, "is_home": False},
    {"name": "Hyderabad, India", "lat": 17.3850, "lon": 78.4867, "is_home": False},
    {"name": "London, UK", "lat": 51.5074, "lon": -0.1278, "is_home": False},
    {"name": "Singapore", "lat": 1.3521, "lon": 103.8198, "is_home": False}
]

KNOWN_DEVICES = [
    {"id": "DEV-USER-PRIMARY-PIXEL8", "type": "Google Pixel 8 (Android 14)", "trusted": True},
    {"id": "DEV-USER-LAPTOP-MACBOOK", "type": "MacBook Air M2 (macOS Chrome)", "trusted": True},
    {"id": "DEV-USER-WORK-WIN11", "type": "Windows 11 Work PC (Edge)", "trusted": True}
]

UNKNOWN_DEVICES = [
    {"id": "DEV-ROGUE-EMULATOR-881", "type": "Android VM Emulator / Rooted", "trusted": False},
    {"id": "DEV-UNKNOWN-TOR-BROWSER", "type": "Tor Browser Linux (Hidden Node)", "trusted": False},
    {"id": "DEV-NEW-IPHONE-UNRECOGNIZED", "type": "iPhone 15 Pro (Unregistered UUID)", "trusted": False}
]

BENEFICIARIES = [
    {"id": "BEN-SALARY-CREDIT", "trusted": True, "type": "ORGANIZATION"},
    {"id": "BEN-SUPERMARKET-LOCAL", "trusted": True, "type": "MERCHANT"},
    {"id": "BEN-UTILITY-POWER-CO", "trusted": True, "type": "UTILITY"},
    {"id": "BEN-FAMILY-MEMBER", "trusted": True, "type": "P2P"},
    {"id": "BEN-UNKNOWN-MULE-ACCOUNT-99", "trusted": False, "type": "SUSPICIOUS_INDIVIDUAL"},
    {"id": "BEN-OFFSHORE-CRYPTO-P2P", "trusted": False, "type": "HIGH_RISK_EXCHANGE"}
]

TRANSACTION_TYPES = ["UPI_TRANSFER", "CARD_PAYMENT", "NET_BANKING", "ATM_WITHDRAWAL"]

def generate_dataset(n_samples: int = 1500, output_dir: str = None):
    if output_dir is None:
        output_dir = str(Path(__file__).resolve().parents[1] / "data")
    os.makedirs(output_dir, exist_ok=True)
    
    records = []
    base_time = datetime.now(timezone.utc) - timedelta(days=30)
    
    # User 1 is our main demo customer with primary account
    account_id = 1
    masked_acc = "XXXX-XXXX-XXXX-4521"
    
    # 85% normal, 15% fraudulent/suspicious
    current_time = base_time
    for i in range(n_samples):
        is_fraud = random.random() < 0.15
        
        # Advance time: normal transactions spaced by hours; fraud bursts clustered closely
        if is_fraud and random.random() < 0.5:
            # Velocity burst: transaction occurs within 1-3 minutes of prior
            current_time += timedelta(minutes=random.randint(1, 4))
        else:
            current_time += timedelta(hours=random.randint(4, 36), minutes=random.randint(5, 55))
            
        if not is_fraud:
            amount = round(random.uniform(250.0, 3200.0), 2)
            device = random.choice(KNOWN_DEVICES)
            location = LOCATIONS[0] # Normal Home location: Bengaluru
            beneficiary = random.choice([b for b in BENEFICIARIES if b["trusted"]])
            tx_type = random.choice(["UPI_TRANSFER", "CARD_PAYMENT", "NET_BANKING"])
        else:
            # Suspicious patterns
            fraud_flavor = random.choice(["high_amount", "location_jump", "rapid_burst", "new_device_offshore"])
            if fraud_flavor == "high_amount":
                amount = round(random.uniform(65000.0, 185000.0), 2)
                device = random.choice(UNKNOWN_DEVICES)
                location = random.choice(LOCATIONS[1:])
                beneficiary = random.choice([b for b in BENEFICIARIES if not b["trusted"]])
                tx_type = "NET_BANKING"
            elif fraud_flavor == "location_jump":
                amount = round(random.uniform(15000.0, 75000.0), 2)
                device = random.choice(UNKNOWN_DEVICES)
                location = LOCATIONS[4] # London
                beneficiary = random.choice(BENEFICIARIES)
                tx_type = "UPI_TRANSFER"
            else:
                amount = round(random.uniform(40000.0, 95000.0), 2)
                device = random.choice(UNKNOWN_DEVICES)
                location = random.choice(LOCATIONS[1:])
                beneficiary = random.choice([b for b in BENEFICIARIES if not b["trusted"]])
                tx_type = "UPI_TRANSFER"
                
        records.append({
            "transaction_id": f"TX-SYNTH-{1000 + i}",
            "account_id": account_id,
            "masked_account_number": masked_acc,
            "amount": amount,
            "transaction_type": tx_type,
            "timestamp": current_time.isoformat(),
            "location": location["name"],
            "latitude": location["lat"],
            "longitude": location["lon"],
            "device_id": device["id"],
            "device_type": device["type"],
            "device_trusted": 1 if device["trusted"] else 0,
            "beneficiary_id": beneficiary["id"],
            "is_fraud": 1 if is_fraud else 0,
            "synthetic_label": "SYNTHETIC DATA — HACKATHON DEMO"
        })
        
    df = pd.DataFrame(records)
    csv_path = os.path.join(output_dir, "synthetic_transactions.csv")
    df.to_csv(csv_path, index=False)
    print(f"Generated {len(df)} synthetic transactions at {csv_path} (Fraud rate: {df['is_fraud'].mean():.2%})")
    
    # Save accounts.csv
    accounts_df = pd.DataFrame([
        {"id": 1, "user_id": 4, "masked_account_number": "XXXX-XXXX-XXXX-4521", "account_type": "SAVINGS", "account_status": "ACTIVE"},
        {"id": 2, "user_id": 4, "masked_account_number": "XXXX-XXXX-XXXX-8834", "account_type": "CHECKING", "account_status": "ACTIVE"},
        {"id": 3, "user_id": 2, "masked_account_number": "XXXX-XXXX-XXXX-1120", "account_type": "SALARY", "account_status": "ACTIVE"}
    ])
    accounts_df.to_csv(os.path.join(output_dir, "accounts.csv"), index=False)
    
    # Save devices.csv
    devices_df = pd.DataFrame(KNOWN_DEVICES + UNKNOWN_DEVICES)
    devices_df.to_csv(os.path.join(output_dir, "devices.csv"), index=False)
    
    # Save locations.csv
    locations_df = pd.DataFrame(LOCATIONS)
    locations_df.to_csv(os.path.join(output_dir, "locations.csv"), index=False)
    
    return df

if __name__ == "__main__":
    generate_dataset()
