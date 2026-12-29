import os
from pathlib import Path
import joblib
import numpy as np
from typing import Dict, Any, List, Tuple
from ml.feature_engineering.features import FEATURE_NAMES

MODEL_PATH = str(Path(__file__).resolve().parents[3] / "ml" / "models" / "fraud_model.joblib")

class SHAPRiskExplainer:
    def __init__(self, model_path: str = MODEL_PATH):
        self.model_path = model_path
        self.model = None
        self.explainer = None
        self._initialize()

    def _initialize(self):
        if os.path.exists(self.model_path):
            try:
                self.model = joblib.load(self.model_path)
                import shap
                self.explainer = shap.TreeExplainer(self.model)
            except Exception as e:
                print(f"SHAP initialization note: {e}")
                self.explainer = None

    def explain_transaction(self, features: Dict[str, float]) -> Dict[str, Any]:
        """
        Computes SHAP feature attribution values for a transaction and returns
        ranked risk factors and a dynamically formulated RAG query.
        """
        feature_vector = [features.get(name, 0.0) for name in FEATURE_NAMES]
        shap_factors = []

        if self.explainer is not None and self.model is not None:
            try:
                x = np.array([feature_vector])
                raw_shap = self.explainer.shap_values(x)
                if isinstance(raw_shap, list):
                    vals = raw_shap[1][0] # class 1 (fraud)
                elif len(raw_shap.shape) == 3:
                    vals = raw_shap[0, :, 1]
                else:
                    vals = raw_shap[0]
            except Exception:
                vals = self._heuristic_attribution(features)
        else:
            vals = self._heuristic_attribution(features)

        # Human-friendly descriptions (Plain English, easy for anyone to understand)
        descriptions = {
            "transaction_amount": lambda v: f"Transfer amount is ₹{v:,.2f}",
            "amount_deviation": lambda v: f"Amount is {v:.1f} times larger than what this customer normally spends",
            "transactions_last_5_minutes": lambda v: f"Unusually fast activity: {int(v)} transfers made within just 5 minutes",
            "transactions_last_1_hour": lambda v: f"Frequent activity: {int(v)} transactions made in the past hour",
            "new_device": lambda v: "Sent from a completely new phone or computer never used before",
            "new_location": lambda v: "Payment made from an unfamiliar city or location",
            "distance_from_usual_location": lambda v: f"Sent from {v:,.0f} km away from customer's home city",
            "new_beneficiary": lambda v: "Money sent to a new receiver for the very first time",
            "network_risk": lambda v: f"The receiver account has suspicious links to known fraud cases ({v:.0%})",
            "historical_fraud_count": lambda v: f"This account had {int(v)} previously reported suspicious incidents",
            "off_hours": lambda v: "Late-night transaction (between 1:00 AM and 5:00 AM)"
        }

        for idx, name in enumerate(FEATURE_NAMES):
            val = float(vals[idx])
            feat_val = features.get(name, 0.0)
            desc_func = descriptions.get(name, lambda v: f"{name} = {v}")
            
            # Meaningful risk contribution
            if abs(val) > 0.01 or (feat_val > 0 and name in ["new_device", "new_location", "transactions_last_5_minutes", "amount_deviation"]):
                shap_factors.append({
                    "feature": name,
                    "shap_value": round(val, 4),
                    "impact": "HIGH_RISK" if val > 0.05 else "MODERATE_RISK" if val > 0.01 else "BASELINE",
                    "description": desc_func(feat_val),
                    "feature_value": feat_val
                })

        # Sort descending by risk contribution
        shap_factors.sort(key=lambda x: x["shap_value"], reverse=True)

        # Synthesize targeted RAG Query from top positive SHAP risk factors
        top_factors = [f for f in shap_factors if f["shap_value"] > 0][:4]
        rag_query_terms = []
        for f in top_factors:
            fn = f["feature"]
            if "amount" in fn:
                rag_query_terms.append("abnormal amount deviation exceeding baseline")
            elif "5_minutes" in fn or "velocity" in fn:
                rag_query_terms.append("high velocity rapid transaction burst")
            elif "device" in fn:
                rag_query_terms.append("new unrecognized device hardware fingerprint")
            elif "location" in fn or "distance" in fn:
                rag_query_terms.append("impossible travel location anomaly displacement")
            elif "beneficiary" in fn or "network" in fn:
                rag_query_terms.append("mule account network risk cluster")

        if not rag_query_terms:
            rag_query_terms = ["transaction monitoring baseline risk evaluation"]

        rag_query = ", ".join(dict.fromkeys(rag_query_terms))

        return {
            "shap_factors": shap_factors,
            "top_positive_factors": top_factors,
            "rag_query": rag_query
        }

    def _heuristic_attribution(self, features: Dict[str, float]) -> List[float]:
        """Fallback feature attribution if model tree explainer is unavailable."""
        vals = []
        for name in FEATURE_NAMES:
            val = 0.0
            if name == "amount_deviation" and features.get("amount_deviation", 0) > 3.0:
                val = 0.28
            elif name == "transactions_last_5_minutes" and features.get("transactions_last_5_minutes", 0) >= 2:
                val = 0.22
            elif name == "new_device" and features.get("new_device", 0) == 1.0:
                val = 0.18
            elif name == "new_location" and features.get("new_location", 0) == 1.0:
                val = 0.16
            elif name == "network_risk" and features.get("network_risk", 0) > 0.4:
                val = 0.12
            elif name == "transaction_amount" and features.get("transaction_amount", 0) > 50000:
                val = 0.14
            else:
                val = 0.01
            vals.append(val)
        return vals

shap_explainer = SHAPRiskExplainer()
