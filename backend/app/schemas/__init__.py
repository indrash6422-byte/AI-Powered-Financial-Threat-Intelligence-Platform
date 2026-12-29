from datetime import datetime
from typing import Optional, List, Dict, Any
from pydantic import BaseModel, EmailStr, Field, ConfigDict
from app.models.user import UserRole

# ============================================================
# Auth Schemas
# ============================================================
class UserRegister(BaseModel):
    name: str = Field(..., min_length=2, max_length=100)
    email: EmailStr
    password: str = Field(..., min_length=8, max_length=72)
    role: Optional[UserRole] = UserRole.CUSTOMER

class UserLogin(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=6, max_length=72)

class MFAVerifyRequest(BaseModel):
    email: EmailStr
    mfa_code: str = Field(..., min_length=6, max_length=6)

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in: int
    user_id: int
    email: str
    name: str
    role: str
    mfa_required: bool = False

class MFARequiredResponse(BaseModel):
    mfa_required: bool = True
    email: str
    message: str = "DEMO MFA — Enter verification code (Demo default: 123456)"

class UserOut(BaseModel):
    id: int
    name: str
    email: str
    role: str
    mfa_enabled: bool
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)

# ============================================================
# Transaction Schemas
# ============================================================
class TransactionCreate(BaseModel):
    account_id: int = Field(..., gt=0)
    amount: float = Field(..., gt=0, le=10000000.0) # Numeric, positive, reasonable upper limit
    transaction_type: str = Field("UPI_TRANSFER", min_length=2, max_length=50)
    location: str = Field("Bengaluru, India", min_length=2, max_length=120)
    latitude: Optional[float] = Field(12.9716, ge=-90.0, le=90.0)
    longitude: Optional[float] = Field(77.5946, ge=-180.0, le=180.0)
    device_id: str = Field(..., min_length=2, max_length=100)
    beneficiary_id: str = Field(..., min_length=2, max_length=100)

class TransactionOut(BaseModel):
    id: int
    account_id: int
    masked_account_number: Optional[str] = "XXXX-XXXX-XXXX-4521"
    amount: float
    transaction_type: str
    timestamp: datetime
    location: str
    latitude: Optional[float]
    longitude: Optional[float]
    device_id: str
    beneficiary_id: str
    status: str
    risk_score: Optional[float] = None
    risk_level: Optional[str] = None

    model_config = ConfigDict(from_attributes=True)

# ============================================================
# Fraud Alert Schemas
# ============================================================
class FraudAlertOut(BaseModel):
    id: int
    transaction_id: int
    masked_account_number: Optional[str] = "XXXX-XXXX-XXXX-4521"
    amount: Optional[float] = 0.0
    location: Optional[str] = ""
    device_id: Optional[str] = ""
    beneficiary_id: Optional[str] = ""
    risk_score: float
    risk_level: str
    reasons: List[str]
    recommended_action: str
    status: str
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)

class AlertStatusUpdate(BaseModel):
    status: str = Field(..., pattern="^(OPEN|UNDER_REVIEW|RESOLVED|DISMISSED)$")

# ============================================================
# AI & Investigation Schemas
# ============================================================
class AIInvestigationRequest(BaseModel):
    query: str = Field(..., min_length=3, max_length=1000)
    transaction_id: Optional[int] = None
    provider: Optional[str] = Field(None, description="LLM provider: 'local_rag', 'gemini', or 'openai'")
    api_key: Optional[str] = Field(None, max_length=256, description="Optional API key for Gemini or OpenAI")

class AIInvestigationResponse(BaseModel):
    query: str
    response: str
    facts: List[str]
    citations: List[str]
    model_used: Optional[str] = "Grounded RAG Synthesizer (Local)"
    risk_score: Optional[float] = None
    shap_factors: Optional[List[Dict[str, Any]]] = None
    rag_query: Optional[str] = None
    retrieved_evidence: Optional[Dict[str, Any]] = None
    ai_report: Optional[Dict[str, str]] = None

class RAGDocumentCreate(BaseModel):
    filename: str = Field(..., min_length=2, max_length=120)
    category: Optional[str] = Field("custom_guidelines", min_length=2, max_length=60)
    content: str = Field(..., min_length=10, max_length=500000)

# ============================================================
# Security & Audit Schemas
# ============================================================
class AuditLogOut(BaseModel):
    id: int
    user_id: Optional[int]
    user_email: Optional[str]
    action: str
    resource: str
    ip_address: str
    metadata_json: Optional[str]
    timestamp: datetime

    model_config = ConfigDict(from_attributes=True)

class SecurityEventOut(BaseModel):
    id: int
    event_type: str
    ip_address: str
    user_email: Optional[str]
    severity: str
    details: Optional[str]
    timestamp: datetime

    model_config = ConfigDict(from_attributes=True)
