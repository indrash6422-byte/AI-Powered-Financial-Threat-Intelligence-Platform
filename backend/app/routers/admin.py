from typing import List
from pydantic import BaseModel
from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy.orm import Session
from app.database import get_db
from app.models.user import User, UserRole
from app.schemas import UserOut
from app.security.rbac import require_roles
from app.audit.audit_service import record_audit_log

router = APIRouter(prefix="/admin", tags=["Administration & User Management"])

class RoleUpdateRequest(BaseModel):
    role: UserRole

@router.get("/users", response_model=List[UserOut])
async def list_users(
    current_user: User = Depends(require_roles([UserRole.ADMIN])),
    db: Session = Depends(get_db)
):
    users = db.query(User).order_by(User.id.asc()).all()
    return users

@router.patch("/users/{user_id}/role", response_model=UserOut)
async def update_user_role(
    user_id: int,
    payload: RoleUpdateRequest,
    request: Request,
    current_user: User = Depends(require_roles([UserRole.ADMIN])),
    db: Session = Depends(get_db)
):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found.")

    old_role = user.role.value
    user.role = payload.role
    db.commit()
    db.refresh(user)

    record_audit_log(
        db,
        action="USER_ROLE_CHANGED",
        resource=f"USER-{user.id}",
        user_id=current_user.id,
        user_email=current_user.email,
        ip_address=request.client.host if request.client else "127.0.0.1",
        metadata={"target_user": user.email, "old_role": old_role, "new_role": user.role.value}
    )

    return user
