# Fraud Investigation Standard Operating Procedure — Escalation Protocol
*Synthetic Protocol Reference: FINSEC-SOP-2026-14*

## 1. Scope & Objective
This procedure instructs Level 1 and Level 2 Fraud Analysts on the structured remediation of high-risk transactions flagged by the automated detection engine.

## 2. Mandatory Analyst Workflow for High-Risk Alerts (Score >= 71)
1. **Evidence Verification**:
   - Inspect the automated evidence list. Confirm whether amount deviation, velocity spike, new device, or location mismatch occurred.
   - Do NOT override an automated block without reviewing the Network Graph.
2. **Network Graph Inspection**:
   - Trace the recipient beneficiary across other active accounts.
   - Check if the originating device is linked to multiple disparate user accounts (indicating account takeover or bot syndicates).
3. **Account History Review**:
   - Compare the flagged transaction with the prior 90-day baseline spending curve.
   - Check if any recent contact/credential update preceded the transaction by less than 24 hours.
4. **Action Determination**:
   - **CONFIRM_FRAUD**: If device is rogue and beneficiary has multiple chargebacks -> Freeze account, block transaction, dispatch urgent customer alert.
   - **DISMISS_FALSE_POSITIVE**: If user verified transaction through authenticated step-up challenge -> Unfreeze, update device trust registry, record audit reasoning.
   - **ESCALATE_TO_MANAGER**: If total involved exposure exceeds ₹100,000 across connected network nodes.
