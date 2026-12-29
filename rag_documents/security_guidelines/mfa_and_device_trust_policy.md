# Identity, Authentication & Device Trust Policy
*Synthetic Protocol Reference: FINSEC-SEC-2026-08*

## 1. Authentication Security Requirements
- All user passwords must be hashed using strong one-way cryptographic functions (Argon2id or Bcrypt with cost >= 12).
- Plaintext secrets, raw passwords, or decrypted tokens must never be written to application logs, audit trails, or client responses.
- JSON Web Tokens (JWT) must use short lifespans (<= 120 minutes) with digital signatures (HMAC-SHA256).

## 2. Multi-Factor Authentication (MFA)
- Step-up verification (OTP/MFA) is mandatory for:
  - Account logins from unrecognized devices.
  - Transactions exceeding critical risk thresholds (> 70 Risk Score).
  - Administrative role assignment and sensitive system configuration changes.
- For hackathon demonstration environments, simulated MFA verification codes verify cryptographic flow without exposing real telecom endpoints.

## 3. Device Fingerprinting & Authorization
- Trusted devices maintain active session binding with continuous behavioral biometric telemetry.
- Transactions originating from devices marked untrusted or exhibiting rooted/jailbroken indicators must increment transaction risk score by +25 points.
