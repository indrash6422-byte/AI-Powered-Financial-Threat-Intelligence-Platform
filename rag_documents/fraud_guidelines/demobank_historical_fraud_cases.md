# DemoBank — Historical Fraud Cases (Forensic Repository)

## Document Metadata & Demonstration Notice
- **Document Title**: Historical Fraud Cases Reference Repository
- **Version**: 1.0 | **Source**: DemoBank Fraud & Risk Analytics
- **Category**: `historical_fraud_case`
- **Notice**: Synthetic case studies developed for risk engine calibration, RAG forensic matching, and fraud analyst decision-support.

## CASE-001 — Account Takeover (ATO)
- **Incident Scenario**: An established corporate/retail account is suddenly accessed from a previously unseen terminal hardware ID. Within an 8-minute window, 6 rapid fund transfers are initiated totaling an amount orders of magnitude above historical normal activity.
- **Primary Indicators**: New/unrecognized device ID, extreme transaction velocity burst, abnormal ticket size, anomalous temporal/access context.
- **Suggested Investigation & Protocol**:
  1. Enforce immediate automated transaction hold and temporary debit freeze on the account.
  2. Verify customer identity via registered out-of-band voice channel.
  3. Conduct forensic review of recent login authentication events, credential updates, and device footprint.
- **RAG Tags**: `account_takeover`, `transaction_velocity`, `device_anomaly`, `location_anomaly`, `beneficiary_risk`, `linked_accounts`.

## CASE-002 — High-Velocity Card Testing
- **Incident Scenario**: A payment card exhibits a rapid sequence of low-value micro-authorization requests across multiple distinct online merchant categories within seconds, immediately followed by a large high-value transaction attempt.
- **Primary Indicators**: Rapid successive authorization bursts, high merchant diversity, sudden ticket size scaling.
- **Suggested Investigation & Protocol**:
  1. Trigger dynamic step-up verification challenge or temporarily block the card credentials.
  2. Review terminal fingerprinting, 3D-Secure authentication logs, and merchant risk categories.
- **RAG Tags**: `account_takeover`, `transaction_velocity`, `device_anomaly`, `location_anomaly`, `beneficiary_risk`, `linked_accounts`.

## CASE-003 — Impossible Travel Pattern (Spatial Displacement)
- **Incident Scenario**: An authenticated transaction originates in one geographical metropolitan area, and within a short timeframe (e.g., 42 minutes), another transaction originates from a distant city (e.g., Delhi to Mumbai), requiring physical travel speed exceeding commercial transit capabilities (>800 km/h).
- **Primary Indicators**: Significant geographic displacement, short temporal interval, anomalous concurrent device/location pairing.
- **Suggested Investigation & Protocol**:
  1. Generate real-time location anomaly alert.
  2. Intercept subsequent transactions and require biometric/step-up 2FA re-authentication.
  3. Verify whether proxy/VPN or IP spoofing masking is present.
- **RAG Tags**: `account_takeover`, `transaction_velocity`, `device_anomaly`, `location_anomaly`, `beneficiary_risk`, `linked_accounts`.

## CASE-004 — Shared Device Network (Syndicate Clustering)
- **Incident Scenario**: A single hardware terminal client identifier (device ID / MAC hash) is observed initiating transactions or managing credentials across multiple completely unrelated customer account numbers within a narrow timeframe.
- **Primary Indicators**: Shared device ID across distinct customer CIFs, synchronized out-of-pattern fund movements, common external IP subnet.
- **Suggested Investigation & Protocol**:
  1. Query NetworkX relationship graph for entity link clustering.
  2. Identify all accounts associated with the terminal fingerprint and flag for coordinated syndicate review.
  3. Restrict outgoing transfers across the clustered accounts pending compliance review.
- **RAG Tags**: `account_takeover`, `transaction_velocity`, `device_anomaly`, `location_anomaly`, `beneficiary_risk`, `linked_accounts`.

## CASE-005 — New Beneficiary + High-Value Transfer
- **Incident Scenario**: A newly created beneficiary account is registered on the customer portal, followed within less than 30 minutes by a high-value outgoing transfer representing several hundred percent of the customer's 30-day baseline ticket.
- **Primary Indicators**: Rapid transfer following beneficiary addition, abnormal monetary volume, minimal cooling-off interval.
- **Suggested Investigation & Protocol**:
  1. Enforce automated transaction hold under cooling-off compliance rules.
  2. Verify beneficiary account ownership and screen against known money mule lists.
  3. Conduct two-way customer verification before releasing settlement.
- **RAG Tags**: `account_takeover`, `transaction_velocity`, `device_anomaly`, `location_anomaly`, `beneficiary_risk`, `linked_accounts`.

## CASE-006 — Money Mule Pass-Through Layering
- **Incident Scenario**: An account with low historical volume or dormant status suddenly receives multiple high-value incoming credits from diverse third-party sources, followed immediately by rapid successive debit disbursements or cash withdrawals, leaving near-zero ledger balance.
- **Primary Indicators**: Sudden velocity/volume spike on low-activity account, rapid pass-through transit with minimal dwell time, fragmented recipient network.
- **Suggested Investigation & Protocol**:
  1. Escalate to AML Compliance unit for enhanced review.
  2. Perform graph link analysis to trace funding originators and terminal cash-out nodes.
  3. File Suspicious Transaction Report (STR / Form SAR-F1) with FIU-IND.
- **RAG Tags**: `account_takeover`, `transaction_velocity`, `device_anomaly`, `location_anomaly`, `beneficiary_risk`, `linked_accounts`.
