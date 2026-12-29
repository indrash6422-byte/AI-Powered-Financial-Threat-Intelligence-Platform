import time
from collections import defaultdict
from typing import Dict, List, Optional
from fastapi import Request, HTTPException, status
from app.config import settings

class InMemoryRateLimiter:
    def __init__(self):
        # Maps key (e.g. IP + endpoint) to list of unix timestamps
        self.requests: Dict[str, List[float]] = defaultdict(list)

    def is_rate_limited(self, key: str, max_requests: int, window_seconds: int = 60) -> bool:
        now = time.time()
        # Clean timestamps outside window
        self.requests[key] = [t for t in self.requests[key] if now - t < window_seconds]
        
        if len(self.requests[key]) >= max_requests:
            return True
        
        self.requests[key].append(now)
        return False

rate_limiter = InMemoryRateLimiter()

async def check_rate_limit(request: Request, max_requests: Optional[int] = None, window_seconds: int = 60):
    """FastAPI dependency for IP-based rate limiting."""
    client_ip = request.client.host if request.client else "127.0.0.1"
    path = request.url.path
    key = f"{client_ip}:{path}"
    
    limit = max_requests if max_requests is not None else settings.RATE_LIMIT_PER_MINUTE
    
    if rate_limiter.is_rate_limited(key, limit, window_seconds):
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Rate limit exceeded. Too many requests. Please slow down.",
            headers={"Retry-After": str(window_seconds)}
        )

async def check_auth_rate_limit(request: Request):
    """Stricter rate limiting for authentication endpoints to prevent brute-force attacks."""
    await check_rate_limit(request, max_requests=settings.AUTH_RATE_LIMIT_PER_MINUTE, window_seconds=60)
