import logging
from fastapi import FastAPI, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.exceptions import RequestValidationError
from starlette.exceptions import HTTPException as StarletteHTTPException
from app.config import settings
from app.security.middleware import SecurityHeadersMiddleware, RequestSizeLimitMiddleware
from app.routers import auth, transactions, fraud, investigation, ai, security, admin, demo
from app.database import Base, engine, SessionLocal
from app.security.password import hash_password

from app.models.account import Account
from app.models.audit_log import AuditLog
from app.models.device import Device
from app.models.fraud_alert import FraudAlert
from app.models.security_event import SecurityEvent
from app.models.transaction import Transaction
from app.models.user import User, UserRole

# Configure structured logging
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s"
)
logger = logging.getLogger("fraud_detection_api")

app = FastAPI(
    title="FinSecure Sentinel™ — Fraud Risk Management System",
    description=(
        "Enterprise Core Banking Fraud Risk Management System (FRMS) for real-time transaction monitoring, "
        "multi-contextual behavioral scoring, topological entity correlation, and automated regulatory reporting."
    ),
    version="2.4.0",
    docs_url="/docs",
    redoc_url="/redoc",
    openapi_url="/openapi.json"
)
@app.on_event("startup")
async def initialize_database():
    logger.info("Initializing database tables...")
    logger.info("Database driver in use: %s", engine.url.drivername)

    Base.metadata.create_all(bind=engine)
    logger.info("Database tables initialized successfully.")

    # Seed each demo account independently. Existing users are never overwritten.
    demo_users = [
        {
            "name": "System Administrator",
            "email": "admin@finsecure.com",
            "password": "AdminSecurePass123!",
            "role": UserRole.ADMIN,
        },
        {
            "name": "Elena Rostova (Lead Analyst)",
            "email": "analyst@finsecure.com",
            "password": "AnalystPass123!",
            "role": UserRole.FRAUD_ANALYST,
        },
        {
            "name": "Marcus Vance (Risk Manager)",
            "email": "manager@finsecure.com",
            "password": "ManagerPass123!",
            "role": UserRole.MANAGER,
        },
        {
            "name": "Rahul Sharma (Customer)",
            "email": "customer@finsecure.com",
            "password": "CustomerPass123!",
            "role": UserRole.CUSTOMER,
        },
    ]

    db = SessionLocal()
    try:
        created_count = 0
        for item in demo_users:
            existing_user = db.query(User).filter(
                User.email == item["email"]
            ).first()

            if existing_user:
                logger.info("Demo account already exists: %s", item["email"])
                continue

            db.add(User(
                name=item["name"],
                email=item["email"],
                password_hash=hash_password(item["password"]),
                role=item["role"],
                mfa_enabled=True,
            ))
            created_count += 1

        db.commit()
        logger.info("Demo account seeding complete. Newly created: %s", created_count)
    except Exception:
        db.rollback()
        logger.exception("Demo account seeding failed.")
        raise
    finally:
        db.close()

# 1. Defense in Depth: Security Middleware
app.add_middleware(SecurityHeadersMiddleware)
app.add_middleware(RequestSizeLimitMiddleware)

# 2. Secure CORS Configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
    allow_headers=["*"],
)

# 3. Safe Error Handling — Never leak stack traces, database credentials, or internal secrets
@app.exception_handler(StarletteHTTPException)
async def http_exception_handler(request: Request, exc: StarletteHTTPException):
    return JSONResponse(
        status_code=exc.status_code,
        content={"detail": exc.detail}
    )

@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, exc: RequestValidationError):
    # Sanitize validation error details
    errors = []
    for err in exc.errors():
        loc = " -> ".join([str(x) for x in err.get("loc", []) if x != "body"])
        errors.append(f"{loc}: {err.get('msg')}")
    return JSONResponse(
        status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
        content={"detail": "Invalid request input parameters.", "errors": errors}
    )

@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    # Log full technical traceback on the server internally
    logger.exception(f"Unhandled server error at {request.method} {request.url.path}: {exc}")
    # Return safe, non-technical error to the client
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content={"detail": "An internal error occurred. Technical details have been securely logged."}
    )

# 4. Mount API Routers
API_PREFIX = settings.API_V1_STR
app.include_router(auth.router, prefix=API_PREFIX)
app.include_router(transactions.router, prefix=API_PREFIX)
app.include_router(fraud.router, prefix=API_PREFIX)
app.include_router(investigation.router, prefix=API_PREFIX)
app.include_router(ai.router, prefix=API_PREFIX)
app.include_router(security.router, prefix=API_PREFIX)
app.include_router(admin.router, prefix=API_PREFIX)
app.include_router(demo.router, prefix=API_PREFIX)

@app.get(f"{API_PREFIX}/health", tags=["System Health"])
async def health_check():
    return {
        "status": "healthy",
        "service": "FinSecure Sentinel FRMS",
        "environment": "SANDBOX_SIMULATION",
        "regulatory_mode": "ACTIVE",
        "notice": "FinSecure Core Banking FRMS — Simulation Environment"
    }

@app.get("/", include_in_schema=False)
async def root():
    return {
        "app": "FinSecure Sentinel™ — Enterprise Fraud Risk Management System",
        "docs": "/docs",
        "health": f"{settings.API_V1_STR}/health"
    }
