from typing import List
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import func

from app.database import get_db
from app import models, schemas

router = APIRouter(prefix="/api/expenses", tags=["expenses"])
budget_router = APIRouter(prefix="/api/budgets", tags=["budgets"])


@router.get("/", response_model=List[schemas.ExpenseOut])
def list_expenses(db: Session = Depends(get_db)):
    return db.query(models.Expense).order_by(models.Expense.expense_date.desc()).all()


@router.post("/", response_model=schemas.ExpenseOut)
def create_expense(payload: schemas.ExpenseCreate, db: Session = Depends(get_db)):
    item = models.Expense(**payload.model_dump())
    db.add(item)
    db.commit()
    db.refresh(item)
    return item


@router.delete("/{expense_id}")
def delete_expense(expense_id: int, db: Session = Depends(get_db)):
    item = db.query(models.Expense).filter(models.Expense.id == expense_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Expense not found")
    db.delete(item)
    db.commit()
    return {"success": True}


# ---------- Budgets ----------
@budget_router.get("/", response_model=List[schemas.BudgetOut])
def list_budgets(month: str = None, db: Session = Depends(get_db)):
    q = db.query(models.Budget)
    if month:
        q = q.filter(models.Budget.month == month)
    return q.all()


@budget_router.post("/", response_model=schemas.BudgetOut)
def create_budget(payload: schemas.BudgetCreate, db: Session = Depends(get_db)):
    existing = db.query(models.Budget).filter(
        models.Budget.category == payload.category, models.Budget.month == payload.month
    ).first()
    if existing:
        existing.limit_amount = payload.limit_amount
        db.commit()
        db.refresh(existing)
        return existing
    item = models.Budget(**payload.model_dump())
    db.add(item)
    db.commit()
    db.refresh(item)
    return item


@budget_router.delete("/{budget_id}")
def delete_budget(budget_id: int, db: Session = Depends(get_db)):
    item = db.query(models.Budget).filter(models.Budget.id == budget_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Budget not found")
    db.delete(item)
    db.commit()
    return {"success": True}


@budget_router.get("/vs-actual")
def budget_vs_actual(month: str, db: Session = Depends(get_db)):
    """Returns per-category budget limit vs actual spend for a given YYYY-MM month."""
    budgets = db.query(models.Budget).filter(models.Budget.month == month).all()
    result = []
    for b in budgets:
        spent = db.query(func.sum(models.Expense.amount)).filter(
            models.Expense.category == b.category,
            func.strftime("%Y-%m", models.Expense.expense_date) == month,
        ).scalar() or 0.0
        overspent = spent > b.limit_amount
        result.append({
            "category": b.category,
            "limit_amount": b.limit_amount,
            "actual_spent": spent,
            "remaining": b.limit_amount - spent,
            "overspent": overspent,
            "percent_used": round((spent / b.limit_amount * 100), 1) if b.limit_amount else 0,
        })
    return result
