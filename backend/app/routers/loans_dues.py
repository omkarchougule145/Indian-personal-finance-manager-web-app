from datetime import date
from typing import List
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app import models, schemas
from app.utils.emi import calculate_emi, generate_amortization_schedule, outstanding_balance_today

router = APIRouter(prefix="/api/loans-dues", tags=["loans-dues"])


@router.get("/", response_model=List[schemas.LoanDueOut])
def list_loans_dues(db: Session = Depends(get_db)):
    items = db.query(models.LoanDue).order_by(models.LoanDue.created_at.desc()).all()
    # Keep outstanding_amount fresh for loans based on time elapsed
    for item in items:
        if item.item_type == "loan" and item.principal and item.tenure_months and item.start_date:
            item.outstanding_amount = outstanding_balance_today(
                item.principal, item.interest_rate or 0, item.tenure_months, item.start_date
            )
    db.commit()
    return items


@router.post("/", response_model=schemas.LoanDueOut)
def create_loan_due(payload: schemas.LoanDueCreate, db: Session = Depends(get_db)):
    data = payload.model_dump()

    if data["item_type"] == "loan":
        if not (data.get("principal") and data.get("interest_rate") is not None and data.get("tenure_months")):
            raise HTTPException(
                status_code=400,
                detail="For a loan, please provide principal, interest rate, and tenure in months.",
            )
        emi = calculate_emi(data["principal"], data["interest_rate"], data["tenure_months"])
        data["emi_amount"] = emi
        data["outstanding_amount"] = data["principal"]
        if not data.get("start_date"):
            data["start_date"] = date.today()
    else:
        if not data.get("due_amount"):
            raise HTTPException(status_code=400, detail="Please provide the due amount.")

    item = models.LoanDue(**data)
    db.add(item)
    db.commit()
    db.refresh(item)
    return item


@router.patch("/{item_id}", response_model=schemas.LoanDueOut)
def update_loan_due(item_id: int, payload: schemas.LoanDueUpdate, db: Session = Depends(get_db)):
    item = db.query(models.LoanDue).filter(models.LoanDue.id == item_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Loan/Due not found")
    updates = payload.model_dump(exclude_unset=True)
    for k, v in updates.items():
        setattr(item, k, v)

    if item.item_type == "loan" and item.principal and item.interest_rate is not None and item.tenure_months:
        item.emi_amount = calculate_emi(item.principal, item.interest_rate, item.tenure_months)

    db.commit()
    db.refresh(item)
    return item


@router.delete("/{item_id}")
def delete_loan_due(item_id: int, db: Session = Depends(get_db)):
    item = db.query(models.LoanDue).filter(models.LoanDue.id == item_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Loan/Due not found")
    db.delete(item)
    db.commit()
    return {"success": True}


@router.get("/{item_id}/amortization", response_model=List[schemas.AmortizationRow])
def get_amortization(item_id: int, db: Session = Depends(get_db)):
    item = db.query(models.LoanDue).filter(models.LoanDue.id == item_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Loan not found")
    if item.item_type != "loan":
        raise HTTPException(status_code=400, detail="Amortization schedule is only available for loans")
    schedule = generate_amortization_schedule(
        item.principal, item.interest_rate or 0, item.tenure_months, item.start_date or date.today()
    )
    return schedule


@router.post("/{item_id}/payments", response_model=schemas.LoanPaymentOut)
def add_payment(item_id: int, payload: schemas.LoanPaymentCreate, db: Session = Depends(get_db)):
    item = db.query(models.LoanDue).filter(models.LoanDue.id == item_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Loan/Due not found")

    payment = models.LoanPayment(loan_due_id=item_id, **payload.model_dump())
    db.add(payment)

    if item.item_type == "loan" and item.outstanding_amount is not None:
        item.outstanding_amount = max(0.0, item.outstanding_amount - payload.amount_paid)
    else:
        item.status = "paid"

    db.commit()
    db.refresh(payment)
    return payment


@router.get("/{item_id}/payments", response_model=List[schemas.LoanPaymentOut])
def list_payments(item_id: int, db: Session = Depends(get_db)):
    return db.query(models.LoanPayment).filter(models.LoanPayment.loan_due_id == item_id).all()
