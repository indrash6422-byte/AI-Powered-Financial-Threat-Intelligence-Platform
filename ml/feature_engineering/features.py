import math
from typing import Dict, Any, List, Optional, Set
from datetime import datetime, timezone

# Standard baseline coordinates for primary user (Bengaluru, India)
HOME_LAT = 12.9716
HOME_LON = 77.5946

FEATURE_NAMES = [
    "transaction_amount",
    "average_transaction_amount",
    "amount_deviation",
    "transaction_frequency",
    "transactions_last_5_minutes",
    "transactions_last_1_hour",
    "new_device",
    "new_location",
    "distance_from_usual_location",
    "unusual_transaction_type",
    "new_beneficiary",
    "account_age",
    "device_change_frequency",
    "historical_fraud_count",
    "network_risk"
]

def haversine_distance(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Calculate great circle distance between two points in kilometers."""
    R = 6371.0 # Earth radius in km
    dlat = math.radians(lat2 - lat1)
    dlon = math.radians(lon2 - lon1)
    a = (math.sin(dlat / 2) ** 2 +
         math.cos(math.radians(lat1)) * math.cos(math.radians(lat2)) *
         math.sin(dlon / 2) ** 2)
    # Clamp 'a' to [0.0, 1.0] to prevent floating point domain errors in math.sqrt
    a = max(0.0, min(1.0, a))
    c = 2 * math.atan2(math.sqrt(a), math.sqrt(1.0 - a))
    return round(R * c, 2)

def extract_features_from_history(
    current_tx: Dict[str, Any],
    history: List[Dict[str, Any]],
    known_devices: Optional[List[str]] = None,
    known_beneficiaries: Optional[List[str]] = None,
    home_lat: float = HOME_LAT,
    home_lon: float = HOME_LON
) -> Dict[str, float]:
    """
    Extracts 15 comprehensive fraud detection signals based on historical patterns,
    velocity, device characteristics, and geographic displacement.
    """
    devices_set: Set[str] = set(known_devices or ["DEV-USER-PRIMARY-PIXEL8", "DEV-USER-LAPTOP-MACBOOK", "DEV-USER-WORK-WIN11"])
    beneficiaries_set: Set[str] = set(known_beneficiaries or ["BEN-SALARY-CREDIT", "BEN-SUPERMARKET-LOCAL", "BEN-UTILITY-POWER-CO", "BEN-FAMILY-MEMBER"])
    
    amount = float(current_tx.get("amount", 0.0))
    raw_lat = current_tx.get("latitude")
    lat = float(raw_lat) if raw_lat is not None else home_lat
    raw_lon = current_tx.get("longitude")
    lon = float(raw_lon) if raw_lon is not None else home_lon
    device_id = str(current_tx.get("device_id") or "")
    beneficiary_id = str(current_tx.get("beneficiary_id") or "")
    tx_type = str(current_tx.get("transaction_type") or "UPI_TRANSFER")
    
    # Parse timestamp
    def _to_utc(dt_val: Any) -> datetime:
        if isinstance(dt_val, str):
            try:
                parsed = datetime.fromisoformat(dt_val.replace("Z", "+00:00"))
            except Exception:
                parsed = datetime.now(timezone.utc)
        elif isinstance(dt_val, datetime):
            parsed = dt_val
        else:
            parsed = datetime.now(timezone.utc)
        if parsed.tzinfo is None:
            return parsed.replace(tzinfo=timezone.utc)
        return parsed.astimezone(timezone.utc)

    tx_dt = _to_utc(current_tx.get("timestamp"))
        
    # Baseline spending from history
    if history:
        past_amounts = [float(h.get("amount", 0.0)) for h in history]
        avg_amount = sum(past_amounts) / max(len(past_amounts), 1)
        variance = sum((x - avg_amount) ** 2 for x in past_amounts) / max(len(past_amounts), 1)
        std_amount = math.sqrt(variance)
        hist_devices: Set[str] = {str(h.get("device_id")) for h in history if h.get("device_id")}
        hist_beneficiaries: Set[str] = {str(h.get("beneficiary_id")) for h in history if h.get("beneficiary_id")}
        hist_fraud = sum(1 for h in history if h.get("is_fraud") or h.get("status") in ("FLAGGED", "BLOCKED"))
    else:
        avg_amount = 1200.0
        std_amount = 600.0
        hist_devices = set()
        hist_beneficiaries = set()
        hist_fraud = 0

    amount_deviation = (amount - avg_amount) / (std_amount + 1e-4)
    
    # Velocity calculations (last 5 mins, last 1 hour)
    tx_5m = 0
    tx_1h = 0
    for h in history:
        h_time = h.get("timestamp")
        if not h_time:
            continue
        h_dt = _to_utc(h_time)
            
        diff_seconds = abs((tx_dt - h_dt).total_seconds())
        if diff_seconds <= 300: # 5 minutes
            tx_5m += 1
        if diff_seconds <= 3600: # 1 hour
            tx_1h += 1

    # Device & Location signals
    is_new_device = 1.0 if (device_id not in devices_set and device_id not in hist_devices) else 0.0
    dist_home = haversine_distance(home_lat, home_lon, lat, lon)
    is_new_location = 1.0 if dist_home > 50.0 else 0.0
    
    # Beneficiary familiarity
    is_new_beneficiary = 1.0 if (beneficiary_id not in beneficiaries_set and beneficiary_id not in hist_beneficiaries) else 0.0
    
    # Unusual transaction type
    unusual_type = 1.0 if tx_type in ("NET_BANKING", "CRYPTO_SETTLE") and amount > 25000.0 else 0.0
    
    # Network Risk indicator (transfers to known suspicious flags or sudden offshore jumps)
    network_risk = 0.0
    if "CRYPTO" in beneficiary_id or "MULE" in beneficiary_id:
        network_risk += 0.65
    if is_new_device and is_new_location:
        network_risk += 0.30

    features = {
        "transaction_amount": amount,
        "average_transaction_amount": round(avg_amount, 2),
        "amount_deviation": round(amount_deviation, 4),
        "transaction_frequency": float(len(history)),
        "transactions_last_5_minutes": float(tx_5m),
        "transactions_last_1_hour": float(tx_1h),
        "new_device": is_new_device,
        "new_location": is_new_location,
        "distance_from_usual_location": dist_home,
        "unusual_transaction_type": unusual_type,
        "new_beneficiary": is_new_beneficiary,
        "account_age": 180.0, # Synthetic account age in days
        "device_change_frequency": float(len(hist_devices)),
        "historical_fraud_count": float(hist_fraud),
        "network_risk": min(round(network_risk, 2), 1.0)
    }
    
    return features
