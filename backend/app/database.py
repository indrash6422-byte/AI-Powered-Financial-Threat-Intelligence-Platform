import os
import logging
from sqlalchemy import create_engine
from sqlalchemy.orm import declarative_base, sessionmaker
from app.config import settings

logger = logging.getLogger("fraud_engine.database")

# Attempt PostgreSQL primary; fallback to SQLite if PostgreSQL fails to connect or is not running
def get_db_engine():
    db_url = settings.DATABASE_URL

if db_url.startswith("postgres://"):
    db_url = db_url.replace("postgres://", "postgresql+psycopg://", 1)
elif db_url.startswith("postgresql://"):
    db_url = db_url.replace("postgresql://", "postgresql+psycopg://", 1)
    try:
        if db_url.startswith("postgresql"):
            # Test engine with a fast connect timeout
            test_engine = create_engine(
                db_url,
                connect_args={"connect_timeout": 3},
                pool_pre_ping=True
            )
            with test_engine.connect() as conn:
                logger.info("Connected to primary PostgreSQL database.")
            return test_engine
    except Exception as e:
        logger.warning(f"PostgreSQL connection unavailable ({e}). Falling back to SQLite database.")
    
    # SQLite Fallback Engine
    fallback_url = settings.SQLITE_FALLBACK_URL
    sqlite_engine = create_engine(
        fallback_url,
        connect_args={"check_same_thread": False}
    )
    logger.info(f"Using SQLite database at {fallback_url}")
    return sqlite_engine

engine = get_db_engine()
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
