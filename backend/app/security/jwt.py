from datetime import datetime, timedelta, timezone
from typing import Optional, Set
import jwt
from app.config import settings

# In-memory revocation set for logged-out tokens
REVOKED_TOKENS: Set[str] = set()

def create_access_token(data: dict, expires_delta: Optional[timedelta] = None) -> str:
    """Create a signed JWT access token with expiration."""
    to_encode = data.copy()
    now = datetime.now(timezone.utc)
    if expires_delta:
        expire = now + expires_delta
    else:
        expire = now + timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    
    to_encode.update({
        "exp": expire,
        "iat": now,
        "sub": str(data.get("sub", "")),
        "role": data.get("role", "CUSTOMER")
    })
    
    encoded_jwt = jwt.encode(to_encode, settings.JWT_SECRET, algorithm=settings.ALGORITHM)
    return encoded_jwt

def decode_access_token(token: str) -> dict:
    """Decode and validate a JWT access token, checking blacklist and expiration."""
    if token in REVOKED_TOKENS:
        raise jwt.InvalidTokenError("Token has been revoked upon logout")
    
    payload = jwt.decode(
        token,
        settings.JWT_SECRET,
        algorithms=[settings.ALGORITHM],
        options={"verify_exp": True}
    )
    return payload

def revoke_token(token: str) -> None:
    """Add a token to the revocation blacklist."""
    REVOKED_TOKENS.add(token)
