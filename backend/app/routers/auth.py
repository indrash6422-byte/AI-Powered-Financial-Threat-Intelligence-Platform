from datetime import timedelta
from fastapi import APIRouter, Depends, HTTPException, status, Request
from sqlalchemy.orm import Session
from app.database import get_db
from app.config import settings
from app.models.user import User, UserRole
from app.schemas import UserRegister, UserLogin, MFAVerifyRequest, TokenResponse, MFARequiredResponse, UserOut
from app.security.password import hash_password, verify_password
from app.security.jwt import create_access_token, revoke_token
from app.security.auth import get_current_active_user, oauth2_scheme
from app.security.rate_limit import check_auth_rate_limit
from app.audit.audit_service import record_audit_log, record_security_event

router = APIRouter(prefix="/auth", tags=["Authentication & Access Control"])

@router.post("/register", response_model=UserOut, status_code=status.HTTP_201_CREATED)
async def register_user(
    payload: UserRegister,
    request: Request,
    db: Session = Depends(get_db)
):
    # Enforce auth rate limiting
    await check_auth_rate_limit(request)
    client_ip = request.client.host if request.client else "127.0.0.1"

    # Check for existing user
    existing_user = db.query(User).filter(User.email == payload.email).first()
    if existing_user:
        record_security_event(
            db,
            event_type="DUPLICATE_REGISTRATION_ATTEMPT",
            ip_address=client_ip,
            user_email=payload.email,
            severity="LOW",
            details="User tried to register with an already registered email address."
        )
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="An account with this email address already exists."
        )

    # Securely hash password
    hashed_pw = hash_password(payload.password)
    user = User(
        name=payload.name,
        email=payload.email,
        password_hash=hashed_pw,
        role=payload.role or UserRole.CUSTOMER,
        mfa_enabled=True
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    record_audit_log(
        db,
        action="USER_REGISTRATION",
        resource="/auth/register",
        user_id=user.id,
        user_email=user.email,
        ip_address=client_ip,
        metadata={"role": user.role.value, "status": "SUCCESS"}
    )
    return user

@router.post("/login")
async def login(
    payload: UserLogin,
    request: Request,
    db: Session = Depends(get_db)
):
    # Enforce strict brute-force protection
    await check_auth_rate_limit(request)
    client_ip = request.client.host if request.client else "127.0.0.1"

    user = db.query(User).filter(User.email == payload.email).first()
    if not user or not verify_password(payload.password, user.password_hash):
        record_security_event(
            db,
            event_type="FAILED_LOGIN",
            ip_address=client_ip,
            user_email=payload.email,
            severity="HIGH",
            details="Failed password authentication attempt."
        )
        record_audit_log(
            db,
            action="LOGIN_FAILURE",
            resource="/auth/login",
            user_email=payload.email,
            ip_address=client_ip,
            metadata={"status": "INVALID_CREDENTIALS"}
        )
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    # If MFA is enabled, require MFA step-up verification
    if user.mfa_enabled:
        return MFARequiredResponse(
            mfa_required=True,
            email=user.email,
            message="DEMO MFA — Enter verification code (Demo default: 123456)"
        )

    # If MFA is not enabled (or after verify), issue JWT
    token_delta = timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    token = create_access_token(
        data={"sub": str(user.id), "role": user.role.value},
        expires_delta=token_delta
    )

    record_audit_log(
        db,
        action="USER_LOGIN",
        resource="/auth/login",
        user_id=user.id,
        user_email=user.email,
        ip_address=client_ip,
        metadata={"role": user.role.value, "mfa": False}
    )

    return TokenResponse(
        access_token=token,
        token_type="bearer",
        expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        user_id=user.id,
        email=user.email,
        name=user.name,
        role=user.role.value,
        mfa_required=False
    )

@router.post("/verify-mfa", response_model=TokenResponse)
async def verify_mfa(
    payload: MFAVerifyRequest,
    request: Request,
    db: Session = Depends(get_db)
):
    await check_auth_rate_limit(request)
    client_ip = request.client.host if request.client else "127.0.0.1"

    user = db.query(User).filter(User.email == payload.email).first()
    if not user:
        raise HTTPException(status_code=400, detail="User not found.")

    # Validate demo OTP (123456)
    if payload.mfa_code != settings.DEMO_MFA_CODE:
        record_security_event(
            db,
            event_type="INVALID_MFA_ATTEMPT",
            ip_address=client_ip,
            user_email=payload.email,
            severity="HIGH",
            details="Invalid one-time password entered during step-up challenge."
        )
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid MFA authorization code. (Authorized security token: 123456)"
        )

    # Issue signed JWT upon successful MFA
    token_delta = timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    token = create_access_token(
        data={"sub": str(user.id), "role": user.role.value},
        expires_delta=token_delta
    )

    record_audit_log(
        db,
        action="MFA_VERIFIED_LOGIN",
        resource="/auth/verify-mfa",
        user_id=user.id,
        user_email=user.email,
        ip_address=client_ip,
        metadata={"role": user.role.value, "step_up": "COMPLETED"}
    )

    return TokenResponse(
        access_token=token,
        token_type="bearer",
        expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        user_id=user.id,
        email=user.email,
        name=user.name,
        role=user.role.value,
        mfa_required=False
    )

@router.post("/logout")
async def logout(
    token: str = Depends(oauth2_scheme),
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db)
):
    if token:
        revoke_token(token)

    record_audit_log(
        db,
        action="USER_LOGOUT",
        resource="/auth/logout",
        user_id=current_user.id,
        user_email=current_user.email,
        metadata={"revoked": True}
    )
    return {"message": "Successfully logged out. Access token has been revoked."}

@router.get("/me", response_model=UserOut)
async def get_me(current_user: User = Depends(get_current_active_user)):
    return current_user
