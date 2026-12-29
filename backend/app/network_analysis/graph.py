import networkx as nx
from typing import Dict, Any, List, Optional

def build_transaction_network(
    transactions: List[Dict[str, Any]],
    current_tx_id: Optional[str] = None
) -> Dict[str, Any]:
    """
    Constructs a NetworkX graph linking Accounts, Devices, Transactions, Beneficiaries, and Locations.
    Identifies shared devices, cross-account syndicates, and returns serializable nodes and edges.
    """
    G = nx.Graph()
    
    nodes_map = {}
    edges_list = []
    
    for tx in transactions:
        tx_id = str(tx.get("transaction_id") or f"TX-{tx.get('id')}")
        acc_id = str(tx.get("masked_account_number") or f"ACC-{tx.get('account_id')}")
        dev_id = str(tx.get("device_id") or "DEV-UNKNOWN")
        ben_id = str(tx.get("beneficiary_id") or "BEN-UNKNOWN")
        loc_name = str(tx.get("location") or "Bengaluru, India")
        amount = float(tx.get("amount", 0.0))
        is_fraud = bool(tx.get("is_fraud") or tx.get("status") in ("FLAGGED", "BLOCKED"))
        
        # Add Nodes with category metadata
        if acc_id not in nodes_map:
            nodes_map[acc_id] = {"id": acc_id, "label": acc_id, "type": "ACCOUNT", "risk": "LOW"}
        if dev_id not in nodes_map:
            dev_risk = "HIGH" if "ROGUE" in dev_id or "UNKNOWN" in dev_id or "UNRECOGNIZED" in dev_id else "LOW"
            nodes_map[dev_id] = {"id": dev_id, "label": dev_id, "type": "DEVICE", "risk": dev_risk}
        if ben_id not in nodes_map:
            ben_risk = "HIGH" if "MULE" in ben_id or "CRYPTO" in ben_id else "LOW"
            nodes_map[ben_id] = {"id": ben_id, "label": ben_id, "type": "BENEFICIARY", "risk": ben_risk}
        if loc_name not in nodes_map:
            loc_risk = "HIGH" if "London" in loc_name or "Tor" in loc_name else "LOW"
            nodes_map[loc_name] = {"id": loc_name, "label": loc_name, "type": "LOCATION", "risk": loc_risk}
            
        tx_risk = "HIGH" if (is_fraud or amount >= 50000.0) else "LOW"
        nodes_map[tx_id] = {
            "id": tx_id,
            "label": f"{tx_id} (₹{amount:,.0f})",
            "type": "TRANSACTION",
            "risk": tx_risk,
            "is_current": (tx_id == current_tx_id)
        }
        
        # Add Edges
        # Account -> Device
        edges_list.append({"source": acc_id, "target": dev_id, "relation": "USED_DEVICE"})
        # Device -> Transaction
        edges_list.append({"source": dev_id, "target": tx_id, "relation": "ORIGINATED_FROM"})
        # Transaction -> Beneficiary
        edges_list.append({"source": tx_id, "target": ben_id, "relation": "TRANSFERRED_TO"})
        # Account -> Location
        edges_list.append({"source": acc_id, "target": loc_name, "relation": "GEO_PRESENCE"})

    # Build NetworkX graph to compute degree centrality
    for n_id, n_data in nodes_map.items():
        G.add_node(n_id, **n_data)
        
    for edge in edges_list:
        G.add_edge(edge["source"], edge["target"], relation=edge["relation"])
        
    centrality = nx.degree_centrality(G)
    for n_id, cent_val in centrality.items():
        if n_id in nodes_map:
            nodes_map[n_id]["centrality"] = round(cent_val, 4)

    # Detect shared devices (devices connected to > 1 distinct account)
    suspicious_clusters = []
    for n_id, n_data in nodes_map.items():
        if n_data["type"] == "DEVICE":
            connected_accs = [
                nbr for nbr in G.neighbors(n_id) if nodes_map.get(nbr, {}).get("type") == "ACCOUNT"
            ]
            if len(connected_accs) > 1:
                suspicious_clusters.append({
                    "device_id": n_id,
                    "shared_accounts": connected_accs,
                    "reason": "Device shared across multiple distinct user accounts (potential syndicate/device farming)"
                })

    return {
        "nodes": list(nodes_map.values()),
        "edges": edges_list,
        "suspicious_clusters": suspicious_clusters,
        "total_nodes": G.number_of_nodes(),
        "total_edges": G.number_of_edges()
    }
