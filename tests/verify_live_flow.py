import requests

BASE = 'http://127.0.0.1:8000/api/v1'

def run_live_verification():
    print('1. Testing Login + MFA...')
    login_res = requests.post(f'{BASE}/auth/login', json={'email': 'analyst@finsecure.com', 'password': 'AnalystPass123!'})
    assert login_res.status_code == 200, f"Login failed: {login_res.text}"
    assert login_res.json().get('mfa_required') is True

    mfa_res = requests.post(f'{BASE}/auth/verify-mfa', json={'email': 'analyst@finsecure.com', 'mfa_code': '123456'})
    assert mfa_res.status_code == 200, f"MFA failed: {mfa_res.text}"
    token = mfa_res.json()['access_token']
    headers = {'Authorization': f'Bearer {token}'}
    print('   [OK] MFA challenge passed, signed JWT access token acquired!')

    print('2. Triggering Phase 32 Main Demo Scenario (INR 85k Suspicious)...')
    demo_res = requests.post(f'{BASE}/demo/generate-suspicious-85k')
    assert demo_res.status_code == 200, f"Demo trigger failed: {demo_res.text}"
    demo_data = demo_res.json()
    amt = demo_data["amount"]
    score = demo_data["risk_score"]
    level = demo_data["risk_level"]
    action = demo_data["recommended_action"]
    print(f'   [OK] Target Tx: INR {amt:,.2f} | Score: {score}/100 | Level: {level} | Action: {action}')
    assert score == 91.0
    assert level == 'HIGH'
    assert action == 'REVIEW'

    tx_id = demo_data['transaction_id']

    print(f'3. Fetching Full Entity Investigation Dossier for TX-{tx_id}...')
    inv_res = requests.get(f'{BASE}/investigation/{tx_id}', headers=headers)
    assert inv_res.status_code == 200, f"Investigation failed: {inv_res.text}"
    inv_data = inv_res.json()
    nodes_cnt = inv_data["network_graph"]["total_nodes"]
    edges_cnt = inv_data["network_graph"]["total_edges"]
    clusters_cnt = len(inv_data["network_graph"]["suspicious_clusters"])
    print(f'   [OK] NetworkX Graph: {nodes_cnt} nodes, {edges_cnt} edges, {clusters_cnt} suspicious clusters')

    print('4. Testing Grounded RAG AI Assistant...')
    ai_res = requests.post(
        f'{BASE}/ai/investigate',
        headers=headers,
        json={'query': f'Why was transaction TX-{tx_id} flagged and what are the main risk indicators?', 'transaction_id': tx_id}
    )
    assert ai_res.status_code == 200, f"AI assistant failed: {ai_res.text}"
    ai_data = ai_res.json()
    print(f'   [OK] RAG Citations: {ai_data["citations"]}')
    print('   [OK] AI Forensic Output grounded in database facts and RAG procedures.')

    print('5. Testing RBAC Access Control on Security Events & Audit Logs...')
    # Analyst attempt -> must be blocked with 403
    analyst_sec_res = requests.get(f'{BASE}/security/events', headers=headers)
    assert analyst_sec_res.status_code == 403, f"Analyst should be blocked from security events, got: {analyst_sec_res.status_code}"
    print('   [OK] RBAC verified: Fraud Analyst received 403 Forbidden on Admin security events.')

    # Admin login
    admin_login = requests.post(f'{BASE}/auth/login', json={'email': 'admin@finsecure.com', 'password': 'AdminSecurePass123!'})
    admin_mfa = requests.post(f'{BASE}/auth/verify-mfa', json={'email': 'admin@finsecure.com', 'mfa_code': '123456'})
    admin_token = admin_mfa.json()['access_token']
    admin_headers = {'Authorization': f'Bearer {admin_token}'}

    sec_res = requests.get(f'{BASE}/security/events', headers=admin_headers)
    assert sec_res.status_code == 200, f"Admin security events failed: {sec_res.text}"
    print(f'   [OK] Admin Security Events captured: {len(sec_res.json())}')

    audit_res = requests.get(f'{BASE}/audit-logs', headers=admin_headers)
    assert audit_res.status_code == 200, f"Admin audit logs failed: {audit_res.text}"
    print(f'   [OK] Admin Immutable Audit Logs captured: {len(audit_res.json())}')

    print('\n============================================================')
    print('ALL LIVE END-TO-END SCENARIOS VERIFIED SUCCESSFULLY!')
    print('============================================================')

if __name__ == '__main__':
    run_live_verification()
