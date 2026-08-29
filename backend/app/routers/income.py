from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app import models, schemas

router = APIRouter(prefix="/api/income", tags=["income"])


@router.get("/", response_model=List[schemas.IncomeOut])
def list_income(db: Session = Depends(get_db)):
    return db.query(models.Income).order_by(models.Income.date_received.desc()).all()


@router.post("/", response_model=schemas.IncomeOut)
def create_income(payload: schemas.IncomeCreate, db: Session = Depends(get_db)):
    item = models.Income(**payload.model_dump())
    db.add(item)
    db.commit()
    db.refresh(item)
    return item


@router.patch("/{income_id}", response_model=schemas.IncomeOut)
def update_income(income_id: int, payload: schemas.IncomeUpdate, db: Session = Depends(get_db)):
    item = db.query(models.Income).filter(models.Income.id == income_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Income entry not found")
    for k, v in payload.model_dump(exclude_unset=True).items():
        setattr(item, k, v)
    db.commit()
    db.refresh(item)
    return item


@router.delete("/{income_id}")
def delete_income(income_id: int, db: Session = Depends(get_db)):
    item = db.query(models.Income).filter(models.Income.id == income_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Income entry not found")
    db.delete(item)
    db.commit()
    return {"success": True}
