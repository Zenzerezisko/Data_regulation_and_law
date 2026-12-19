"""SQLAlchemy engine, session dependency, and schema initialisation."""

import os
from threading import Lock
from typing import Generator

from sqlalchemy import create_engine
from sqlalchemy.engine import Engine
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker


DATABASE_URL = os.getenv("DATABASE_URL") or os.getenv("POSTGRES_URL") or "sqlite:///./assessments.db"
if DATABASE_URL.startswith("postgres://"):
    DATABASE_URL = DATABASE_URL.replace("postgres://", "postgresql+psycopg://", 1)
elif DATABASE_URL.startswith("postgresql://"):
    DATABASE_URL = DATABASE_URL.replace("postgresql://", "postgresql+psycopg://", 1)
_engine_options = {"pool_pre_ping": True}
if DATABASE_URL.startswith("sqlite"):
    _engine_options["connect_args"] = {"check_same_thread": False}

engine: Engine = create_engine(DATABASE_URL, **_engine_options)
SessionLocal = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)


class Base(DeclarativeBase):
    """Declarative base for all persisted assessment records."""


_schema_lock = Lock()
_schema_initialized = False


def init_db() -> None:
    """Create missing tables for local development and simple deployments."""

    global _schema_initialized
    if _schema_initialized:
        return
    with _schema_lock:
        if _schema_initialized:
            return
        # Import registers mapped classes on Base.metadata.
        from app.database import models  # noqa: F401

        Base.metadata.create_all(bind=engine)
        _schema_initialized = True


def get_db() -> Generator[Session, None, None]:
    """FastAPI dependency that yields a transaction-ready session."""

    if os.getenv("VERCEL") and not (os.getenv("DATABASE_URL") or os.getenv("POSTGRES_URL")):
        raise RuntimeError(
            "Set DATABASE_URL (or POSTGRES_URL) to hosted PostgreSQL in Vercel; "
            "SQLite is only for local development."
        )
    init_db()
    session = SessionLocal()
    try:
        yield session
    finally:
        session.close()
