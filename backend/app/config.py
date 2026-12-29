import os
from typing import List
from pydantic_settings import BaseSettings, SettingsConfigDict

class Settings(BaseSettings):
    # App Information
    APP_NAME: str = "FC-05-Fraud-Detection-Engine"
    ENVIRONMENT: str = "development"
    API_V1_STR: str = "/api/v1"
    
    # Security & Tokens
    SECRET_KEY: str = "super-secret-jwt-key-for-fc05-hackathon-2026-min-32-chars-long"
    JWT_SECRET: str = "super-secret-jwt-key-for-fc05-hackathon-2026-min-32-chars-long"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 120
    
    # Database
    DATABASE_URL: str = "postgresql://fraud_user:fraud_pass@localhost:5432/fraud_detection_db"
    SQLITE_FALLBACK_URL: str = f"sqlite:///{os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', 'fraud_detection.db')).replace(os.sep, '/')}"
    
    # CORS
    ALLOWED_ORIGINS: str = "http://localhost:5173,http://127.0.0.1:5173"
    
    # Rate Limiting
    RATE_LIMIT_PER_MINUTE: int = 60
    AUTH_RATE_LIMIT_PER_MINUTE: int = 15
    
    # RAG & AI Settings
    CHROMA_PERSIST_DIR: str = "./chroma_db"
    LLM_PROVIDER: str = "mock_grounded"
    LLM_API_KEY: str = ""
    
    # Demo Settings
    DEMO_MODE: bool = True
    DEMO_MFA_CODE: str = "123456"

    @property
    def cors_origins(self) -> List[str]:
        return [origin.strip() for origin in self.ALLOWED_ORIGINS.split(",") if origin.strip()]

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

settings = Settings()
