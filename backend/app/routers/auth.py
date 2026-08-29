"""
Simple local PIN-based authentication.

There is only ever one user (single-user local app, no cloud). The PIN is
hashed with SHA-256 + a fixed local salt before storage — this is not meant
to withstand nation-state attackers, just to keep a household member from
casually opening the app.
"""
import hashlib
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app import models, schemas

router = APIRouter(prefix="/api/auth", tags=["auth"])

SALT = "indian-finance-manager-local-salt"


def _hash_pin(pin: str) -> str:
    return hashlib.sha256((SALT + pin).encode()).hexdigest()


@router.get("/status", response_model=schemas.AuthStatus)
def status(db: Session = Depends(get_db)):
    user = db.query(models.User).first()
    return {"is_setup": user is not None}


@router.post("/setup", response_model=schemas.AuthStatus)
def setup(payload: schemas.PinSetup, db: Session = Depends(get_db)):
    existing = db.query(models.User).first()
    if existing:
        raise HTTPException(status_code=400, detail="PIN is already set up. Please log in instead.")
    if not payload.pin.isdigit():
        raise HTTPException(status_code=400, detail="PIN must contain digits only.")
    user = models.User(name=payload.name or "Me", pin_hash=_hash_pin(payload.pin))
    db.add(user)
    db.commit()
    return {"is_setup": True}


@router.post("/login")
def login(payload: schemas.PinLogin, db: Session = Depends(get_db)):
    user = db.query(models.User).first()
    if not user:
        raise HTTPException(status_code=404, detail="No PIN set up yet. Please set up a PIN first.")
    if _hash_pin(payload.pin) != user.pin_hash:
        raise HTTPException(status_code=401, detail="Incorrect PIN. Please try again.")
    return {"success": True, "name": user.name}


@router.post("/reset")
def reset_pin(db: Session = Depends(get_db)):
    """Danger zone: wipes the local user record so a fresh PIN can be set up.
    Does NOT delete financial data."""
    db.query(models.User).delete()
    db.commit()
    return {"success": True}
