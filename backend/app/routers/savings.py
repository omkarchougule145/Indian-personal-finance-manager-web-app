from typing import List
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app import models, schemas

router = APIRouter(prefix="/api/savings", tags=["savings"])


def _with_progress(goal: models.SavingsGoal) -> models.SavingsGoal:
    goal.progress_percent = (
        round(min(goal.current_amount / goal.target_amount * 100, 100), 1)
        if goal.target_amount else 0.0
    )
    return goal


@router.get("/", response_model=List[schemas.SavingsGoalOut])
def list_goals(db: Session = Depends(get_db)):
    goals = db.query(models.SavingsGoal).order_by(models.SavingsGoal.created_at.desc()).all()
    return [_with_progress(g) for g in goals]


@router.post("/", response_model=schemas.SavingsGoalOut)
def create_goal(payload: schemas.SavingsGoalCreate, db: Session = Depends(get_db)):
    goal = models.SavingsGoal(**payload.model_dump())
    db.add(goal)
    db.commit()
    db.refresh(goal)
    return _with_progress(goal)


@router.patch("/{goal_id}", response_model=schemas.SavingsGoalOut)
def update_goal(goal_id: int, payload: schemas.SavingsGoalUpdate, db: Session = Depends(get_db)):
    goal = db.query(models.SavingsGoal).filter(models.SavingsGoal.id == goal_id).first()
    if not goal:
        raise HTTPException(status_code=404, detail="Savings goal not found")
    for k, v in payload.model_dump(exclude_unset=True).items():
        setattr(goal, k, v)
    db.commit()
    db.refresh(goal)
    return _with_progress(goal)


@router.delete("/{goal_id}")
def delete_goal(goal_id: int, db: Session = Depends(get_db)):
    goal = db.query(models.SavingsGoal).filter(models.SavingsGoal.id == goal_id).first()
    if not goal:
        raise HTTPException(status_code=404, detail="Savings goal not found")
    db.delete(goal)
    db.commit()
    return {"success": True}


@router.post("/{goal_id}/transactions", response_model=schemas.SavingsTransactionOut)
def add_transaction(goal_id: int, payload: schemas.SavingsTransactionCreate, db: Session = Depends(get_db)):
    goal = db.query(models.SavingsGoal).filter(models.SavingsGoal.id == goal_id).first()
    if not goal:
        raise HTTPException(status_code=404, detail="Savings goal not found")

    txn = models.SavingsTransaction(goal_id=goal_id, **payload.model_dump())
    db.add(txn)
    goal.current_amount = max(0.0, goal.current_amount + payload.amount)
    db.commit()
    db.refresh(txn)
    return txn


@router.get("/{goal_id}/transactions", response_model=List[schemas.SavingsTransactionOut])
def list_transactions(goal_id: int, db: Session = Depends(get_db)):
    return db.query(models.SavingsTransaction).filter(models.SavingsTransaction.goal_id == goal_id).all()
