
import os
import logging
from sqlalchemy import create_engine
from sqlalchemy.orm import declarative_base, sessionmaker
from app.config import settings

logger = logging.getLogger("fraud_engine.database")


def get_db_engine():
    db_url = settings.DATABASE_URL

    if db_url.startswith("postgres://"):
        db_url = db_url.replace(
            "postgres://",
            "postgresql+psycopg://",
            1
        )
    elif db_url.startswith("postgresql://"):
        db_url = db_url.replace(
            "postgresql://",
            "postgresql+psycopg://",
            1
        )

    if db_url.startswith("postgresql"):
        try:
            test_engine = create_engine(
                db_url,
                connect_args={"connect_timeout": 3},
                pool_pre_ping=True
            )

            with test_engine.connect():
                logger.info("Connected to primary PostgreSQL database.")

            return test_engine

        except Exception as e:
            logger.warning(
                f"PostgreSQL connection unavailable ({e}). "
                "Falling back to SQLite database."
            )

    fallback_url = settings.SQLITE_FALLBACK_URL

    sqlite_engine = create_engine(
        fallback_url,
        connect_args={"check_same_thread": False}
    )

    logger.info(f"Using SQLite database at {fallback_url}")

    return sqlite_engine


engine = get_db_engine()

SessionLocal = sessionmaker(
    autocommit=False,
    autoflush=False,
    bind=engine
)

Base = declarative_base()


def get_db():
    db = SessionLocal()

    try:
        yield db
    finally:
        db.close()
