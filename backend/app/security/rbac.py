from typing import List, Callable
from fastapi import Depends, HTTPException, status
from app.models.user import User, UserRole
from app.security.auth import get_current_active_user

def require_roles(allowed_roles: List[UserRole]) -> Callable:
    """FastAPI dependency to enforce Role-Based Access Control (RBAC)."""
    def role_checker(current_user: User = Depends(get_current_active_user)) -> User:
        if current_user.role not in allowed_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Access denied: You do not have the necessary role permission to access this resource."
            )
        return current_user
    return role_checker
