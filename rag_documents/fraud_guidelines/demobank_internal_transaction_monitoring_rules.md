# DemoBank — Internal Transaction Monitoring Rules

## Document Overview & Status
- **Document Title**: Internal Transaction Monitoring Rules
- **Version**: 1.0 | **Status**: Demonstration / Configurable Operational Standard
- **Owner**: DemoBank Fraud & Risk Operations Team
- **Authority**: DemoBank Internal Policy (distinguished from official statutory regulations)

## Section 1: Risk Detection Rules (Rule IDs BM-001 to BM-010)

| Rule ID | Signal Name | Trigger Condition | Default Action / System Response |
|---|---|---|---|
| **BM-001** | High Velocity | > 5 transactions executed within rolling 10 minutes | Flag for review; step-up composite risk calculation |
| **BM-002** | Abnormal Amount | > 5× customer's 30-day historical moving average | High-risk signal; trigger statistical deviation flag |
| **BM-003** | New Device | Originating from a previously unseen terminal hardware ID | Require additional verification in combination with secondary signals |
| **BM-004** | Location Anomaly | Material geographic displacement from recent transaction location | Generate location velocity alert |
| **BM-005** | Multiple Signals | 3 or more high-risk behavioral signals occurring concurrently | Mandatory escalation to fraud analyst queue |
| **BM-006** | High-Risk Account | Account internally classified as elevated risk profile | Enhanced real-time monitoring and lower threshold ceilings |
| **BM-007** | Failed Authentication | > 3 failed authentication or credential attempts prior to transaction | Hold transaction for interactive verification |
| **BM-008** | New Beneficiary | High-value fund transfer initiated within 30 minutes of beneficiary addition | Immediate transaction hold for out-of-band verification |
| **BM-009** | Unusual Time | Transaction executed outside customer's established activity window | Add temporal anomaly factor to risk scoring |
| **BM-010** | Shared Device | Terminal device identifier linked across multiple unrelated customer accounts | Escalate to fraud investigation for potential mule syndicate review |

## Section 2: Composite Risk Score Decision Thresholds

| Risk Score Range | Classification Level | Default Automated System Action |
|---|---|---|
| **0 – 30** | **LOW** | Automated Approval (unless external AML watchlist controls trigger review) |
| **31 – 60** | **MEDIUM** | Supervisory Monitoring; flag for inspection if multiple anomalies compound |
| **61 – 80** | **HIGH** | Mandated Analyst Review; require secondary verification before final settlement |
| **81 – 100** | **CRITICAL** | Automated Transaction Block & Account Hold pending forensic verification |

## Section 3: Analyst Review & Triage Protocols
Before reaching a final disposition on flagged transactions, fraud risk analysts must evaluate:
1. Complete transactional context and deviation against the 30-day baseline ticket size.
2. Verified device footprint, browser hash, and past hardware authentication history.
3. Geographical transit feasibility (speed of displacement between consecutive transactions).
4. Velocity indicators within the rolling sliding window.
5. Corroborating regulatory evidence retrieved from RAG knowledge documents.

## Section 4: Knowledge Base Metadata
- **Source**: DemoBank Core Banking Platform
- **Authority**: Internal Bank Policy V1.0
- **Classification**: bank_internal_policy
