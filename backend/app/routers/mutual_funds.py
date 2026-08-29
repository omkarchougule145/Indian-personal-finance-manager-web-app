from typing import List
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import func

from app.database import get_db
from app import models, schemas

router = APIRouter(prefix="/api/mutual-funds", tags=["mutual-funds"])


def _with_gains(fund: models.MutualFund, db: Session) -> models.MutualFund:
    invested = db.query(func.sum(models.MFTransaction.amount)).filter(
        models.MFTransaction.fund_id == fund.id,
        models.MFTransaction.transaction_type != "redemption",
    ).scalar() or 0.0
    fund.invested_amount = invested
    fund.gain_loss = round(fund.current_value - invested, 2)
    fund.gain_loss_percent = round((fund.gain_loss / invested * 100), 2) if invested else 0.0
    return fund


@router.get("/", response_model=List[schemas.MutualFundOut])
def list_funds(db: Session = Depends(get_db)):
    funds = db.query(models.MutualFund).order_by(models.MutualFund.created_at.desc()).all()
    return [_with_gains(f, db) for f in funds]


@router.post("/", response_model=schemas.MutualFundOut)
def create_fund(payload: schemas.MutualFundCreate, db: Session = Depends(get_db)):
    fund = models.MutualFund(**payload.model_dump())
    db.add(fund)
    db.commit()
    db.refresh(fund)
    return _with_gains(fund, db)


@router.patch("/{fund_id}", response_model=schemas.MutualFundOut)
def update_fund(fund_id: int, payload: schemas.MutualFundUpdate, db: Session = Depends(get_db)):
    fund = db.query(models.MutualFund).filter(models.MutualFund.id == fund_id).first()
    if not fund:
        raise HTTPException(status_code=404, detail="Mutual fund not found")
    for k, v in payload.model_dump(exclude_unset=True).items():
        setattr(fund, k, v)
    db.commit()
    db.refresh(fund)
    return _with_gains(fund, db)


@router.delete("/{fund_id}")
def delete_fund(fund_id: int, db: Session = Depends(get_db)):
    fund = db.query(models.MutualFund).filter(models.MutualFund.id == fund_id).first()
    if not fund:
        raise HTTPException(status_code=404, detail="Mutual fund not found")
    db.delete(fund)
    db.commit()
    return {"success": True}


@router.post("/{fund_id}/transactions", response_model=schemas.MFTransactionOut)
def add_transaction(fund_id: int, payload: schemas.MFTransactionCreate, db: Session = Depends(get_db)):
    fund = db.query(models.MutualFund).filter(models.MutualFund.id == fund_id).first()
    if not fund:
        raise HTTPException(status_code=404, detail="Mutual fund not found")
    txn = models.MFTransaction(fund_id=fund_id, **payload.model_dump())
    db.add(txn)
    db.commit()
    db.refresh(txn)
    return txn


@router.get("/{fund_id}/transactions", response_model=List[schemas.MFTransactionOut])
def list_transactions(fund_id: int, db: Session = Depends(get_db)):
    return db.query(models.MFTransaction).filter(models.MFTransaction.fund_id == fund_id).all()
