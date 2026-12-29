# Account Takeover (ATO) Incident Remediation Protocol

## Section 1: Indicators of Compromise (IoC)
Account Takeover (ATO) is confirmed when unauthorized external actors obtain credentials and execute actions bypassing legitimate customer control. Key forensic indicators include:
1. Immediate addition of a new beneficiary followed by maximum-limit fund disbursement.
2. Concurrent logins from contradictory geographical IP coordinates (e.g. Delhi and Mumbai within 45 minutes).
3. Unrecognized terminal client ID lacking registered asymmetric key device signature.
4. Changes to registered contact credentials (phone, email) preceding high-value transfers.

## Section 2: Immediate Containment Procedures
Upon detection of primary ATO indicators:
- Enforce an instantaneous **Temporary Debit Hold** on the account via CBS.
- Revoke all active OAuth tokens, web session cookies, and mobile banking refresh tokens.
- Mark all linked beneficiary entities added within the preceding 72 hours as restricted/quarantined.
- Initiate emergency outbound voice verification with customer via verified branch landline or primary registered number.

## Section 3: Evidence Package and Case Closure
The investigating officer must compile:
- Chronological transaction audit trail with millisecond UTC timestamps.
- Originating IP address, GeoIP lookup metadata, and Device Fingerprint hash.
- Network graph export illustrating fund transit path and intermediate mule nodes.
- Copy of Form SAR-F1 submitted to the AML Principal Officer.
