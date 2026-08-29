"""
Database configuration.

Uses SQLite for simple, local, single-user storage (no cloud, no server setup).
The database file `finance.db` is created automatically in the backend folder
the first time the app runs.
"""
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, declarative_base

# SQLite database file lives next to this file, inside backend/
DATABASE_URL = "sqlite:///./finance.db"

# `check_same_thread=False` is required because FastAPI can use the
# connection from different threads (SQLite is fine with this for our
# single-user, local use-case).
engine = create_engine(
    DATABASE_URL, connect_args={"check_same_thread": False}
)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base = declarative_base()


def get_db():
    """FastAPI dependency that yields a DB session and closes it afterwards."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
