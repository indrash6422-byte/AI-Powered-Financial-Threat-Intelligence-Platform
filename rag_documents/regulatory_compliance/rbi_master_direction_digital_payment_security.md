# RBI Master Direction on Digital Payment Security Controls

## Section 1: Real-Time Transaction Monitoring Mandate
Regulated Entities (REs) and scheduled commercial banks must maintain continuous, automated, real-time risk evaluation systems covering all digital transaction payment channels (UPI, IMPS, NEFT, RTGS, Net Banking, Mobile Banking). The monitoring architecture must compute composite risk scores prior to fund settlement.

## Section 2: Mandatory Escalation and Immediate Action Thresholds
1. **Critical Severity (Risk Score 80 - 100)**: 
   - Immediate temporary debit freeze on the originating account.
   - Outgoing transaction blocked at the switch level.
   - Dispatch of SMS/email advisory to customer via registered contact within 60 seconds.
   - Mandatory alert generation in FRMS for senior fraud analyst triage within 15 minutes.
2. **High Severity (Risk Score 70 - 79)**: 
   - Transaction held for second-factor biometric or interactive step-up verification.
   - Escalation to Level-2 compliance queue.
3. **Medium Severity (Risk Score 40 - 69)**: 
   - Transaction cleared under post-execution supervisory monitoring.

## Section 3: Geographic and Velocity Displacement Standards
- **Impossible Travel Velocity**: Any consecutive transaction attempts originating from geographic locations whose Euclidean distance requires an average transit velocity exceeding 700 km/h must be flagged as anomalous physical displacement.
- **Burst Velocity**: Execution of 4 or more transactions within a rolling 15-minute sliding window that exceeds 300% of historical moving-average velocity requires automated transaction deceleration and cooling-off enforcement.

## Section 4: Device Authentication and Hardware Trust
- Digital payment sessions must be bound to authenticated, cryptographically registered hardware terminal identifiers.
- Access attempts from unregistered devices, unrecognized browser fingerprints, or emulated virtualization containers without prior biometric binding must trigger immediate secondary MFA challenge and transaction ceiling enforcement.
