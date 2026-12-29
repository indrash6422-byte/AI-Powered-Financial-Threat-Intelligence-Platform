# Financial Fraud Investigation Standard — Transaction Monitoring Guidelines
*Synthetic Protocol Reference: FINSEC-STD-2026-05*

## 1. Overview
This standard establishes automated thresholds and investigation guidelines for anomalous financial transaction monitoring. All decisions must be grounded in multi-contextual data signals.

## 2. High-Risk Contextual Indicators
An investigation alert is categorized as **HIGH RISK** if any combination of the following indicators is confirmed:
- **Velocity Spike**: More than 3 transactions executed within a 5-minute window or sudden deviation exceeding 400% of historical hourly frequency.
- **Amount Outlier**: Single transaction amount exceeding 5 standard deviations from the user's 30-day baseline average (e.g. ₹85,000+ when average is ₹1,200).
- **Unrecognized Hardware/Device**: Device identifier unseen in the last 90 days, or originating from virtualization/emulator environments.
- **Geographic Impossibility**: Velocity between geographic coordinates that exceeds feasible travel speeds (e.g. Bengaluru to London within 30 minutes).
- **Mule Account / High-Risk Beneficiary**: Transfers to beneficiaries flagged for rapid fund dispersion, offshore cryptocurrency P2P exchanges, or novel unverified recipients.

## 3. Risk Scoring Matrix
- **Score 0 to 30 (LOW)**: Routine transaction matching user historical profiles and trusted devices. Automated Action: `APPROVE`.
- **Score 31 to 70 (MEDIUM)**: Minor anomaly (e.g. known device but slightly higher spending or new merchant). Automated Action: `REVIEW` or secondary challenge.
- **Score 71 to 100 (HIGH)**: Compounded critical indicators (e.g. new device + unusual location + large amount jump). Mandatory Action: `BLOCK` or urgent `REVIEW` by Level 2 Fraud Analyst.
