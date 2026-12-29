import re
from typing import Any, Dict

def mask_account_number(account_str: str) -> str:
    """
    Masks account numbers keeping only the last 4 digits visible.
    Example: 1234567890123456 -> XXXX-XXXX-XXXX-3456
    """
    if not account_str:
        return "XXXX-XXXX"
    
    clean_digits = re.sub(r"\D", "", account_str)
    if len(clean_digits) >= 4:
        last4 = clean_digits[-4:]
        if len(clean_digits) >= 16:
            return f"XXXX-XXXX-XXXX-{last4}"
        elif len(clean_digits) >= 12:
            return f"XXXX-XXXX-{last4}"
        return f"XXXX-{last4}"
    
    # Already masked or short
    if "XXXX" in account_str:
        return account_str
    return f"XXXX-{account_str[-4:] if len(account_str) >= 4 else '0000'}"

def mask_email(email_str: str) -> str:
    """Mask email for privacy e.g. j***n@example.com"""
    if not email_str or "@" not in email_str:
        return "****"
    user, domain = email_str.split("@", 1)
    if len(user) <= 2:
        masked_user = user[0] + "*"
    else:
        masked_user = user[0] + "*" * (len(user) - 2) + user[-1]
    return f"{masked_user}@{domain}"

def sanitize_for_logging(data: Dict[str, Any]) -> Dict[str, Any]:
    """Remove or mask any passwords, secrets, api_keys, or tokens from log dictionaries."""
    sanitized = {}
    sensitive_keys = {"password", "password_hash", "token", "jwt", "secret", "api_key", "otp", "code"}
    for k, v in data.items():
        if any(s in k.lower() for s in sensitive_keys):
            sanitized[k] = "[REDACTED]"
        elif isinstance(v, dict):
            sanitized[k] = sanitize_for_logging(v)
        else:
            sanitized[k] = v
    return sanitized
