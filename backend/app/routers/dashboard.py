from datetime import date, timedelta
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy import func

from app.database import get_db
from app import models, schemas
from app.utils.emi import outstanding_balance_today

router = APIRouter(prefix="/api/dashboard", tags=["dashboard"])


def _monthly_income(db: Session) -> float:
    total = 0.0
    for inc in db.query(models.Income).filter(models.Income.is_recurring == True).all():  # noqa: E712
        if inc.frequency == "monthly":
            total += inc.amount
        elif inc.frequency == "quarterly":
            total += inc.amount / 3
        elif inc.frequency == "yearly":
            total += inc.amount / 12
    return round(total, 2)


@router.get("/summary", response_model=schemas.DashboardSummary)
def summary(db: Session = Depends(get_db)):
    # ---- Loans & liabilities ----
    loans_dues = db.query(models.LoanDue).all()
    total_liabilities = 0.0
    monthly_emi_total = 0.0
    reminders = []
    today = date.today()
    soon = today + timedelta(days=10)

    for item in loans_dues:
        if item.item_type == "loan" and item.principal and item.tenure_months and item.start_date:
            outstanding = outstanding_balance_today(
                item.principal, item.interest_rate or 0, item.tenure_months, item.start_date
            )
            total_liabilities += outstanding
            if outstanding > 0:
                monthly_emi_total += item.emi_amount or 0
                # EMI due date estimate: same day-of-month as start_date
                try:
                    next_due = today.replace(day=min(item.start_date.day, 28))
                    if next_due < today:
                        month = next_due.month + 1
                        year = next_due.year + (1 if month > 12 else 0)
                        month = month if month <= 12 else 1
                        next_due = next_due.replace(year=year, month=month)
                except ValueError:
                    next_due = today
                if today <= next_due <= soon:
                    reminders.append({
                        "type": "EMI",
                        "name": item.name,
                        "amount": item.emi_amount,
                        "due_date": str(next_due),
                    })
        elif item.item_type == "due" and item.status != "paid":
            total_liabilities += item.due_amount or 0
            if item.due_date and today <= item.due_date <= soon:
                reminders.append({
                    "type": "Bill/Due",
                    "name": item.name,
                    "amount": item.due_amount,
                    "due_date": str(item.due_date),
                })

    # ---- Savings ----
    savings_goals = db.query(models.SavingsGoal).all()
    savings_total = sum(g.current_amount for g in savings_goals)

    # ---- Mutual funds ----
    mf_list = db.query(models.MutualFund).all()
    mf_current_value = sum(f.current_value for f in mf_list)
    mf_invested_value = 0.0
    for f in mf_list:
        invested = db.query(func.sum(models.MFTransaction.amount)).filter(
            models.MFTransaction.fund_id == f.id,
            models.MFTransaction.transaction_type != "redemption",
        ).scalar() or 0.0
        mf_invested_value += invested

    # ---- Income & expenses (this month) ----
    monthly_income = _monthly_income(db)
    this_month = today.strftime("%Y-%m")
    monthly_expenses = db.query(func.sum(models.Expense.amount)).filter(
        func.strftime("%Y-%m", models.Expense.expense_date) == this_month
    ).scalar() or 0.0

    # ---- Net worth ----
    total_assets = savings_total + mf_current_value
    net_worth = round(total_assets - total_liabilities, 2)

    loan_burden_percent = round((monthly_emi_total / monthly_income * 100), 1) if monthly_income else 0.0

    # ---- Insights ----
    insights = []
    if monthly_income:
        if loan_burden_percent > 50:
            insights.append(f"⚠️ Your EMIs are {loan_burden_percent}% of your income — that's quite high. Try to keep it under 40%.")
        elif loan_burden_percent > 0:
            insights.append(f"👍 Your EMIs are {loan_burden_percent}% of your income — a manageable level.")
        savings_rate = round((monthly_income - monthly_expenses - monthly_emi_total) / monthly_income * 100, 1)
        if savings_rate < 10:
            insights.append("💡 You're saving less than 10% of your income this month. Consider trimming discretionary spends.")
        else:
            insights.append(f"🎉 You're saving roughly {savings_rate}% of your income this month. Keep it up!")
    if mf_invested_value:
        mf_gain_pct = round((mf_current_value - mf_invested_value) / mf_invested_value * 100, 1)
        if mf_gain_pct >= 0:
            insights.append(f"📈 Your mutual fund portfolio is up {mf_gain_pct}% overall.")
        else:
            insights.append(f"📉 Your mutual fund portfolio is down {abs(mf_gain_pct)}% overall — markets fluctuate, stay invested for the long term.")
    if not insights:
        insights.append("Add some income, loan, savings, or mutual fund entries to see personalised insights here.")

    return {
        "net_worth": net_worth,
        "total_assets": round(total_assets, 2),
        "total_liabilities": round(total_liabilities, 2),
        "monthly_income": monthly_income,
        "monthly_expenses": round(monthly_expenses, 2),
        "monthly_emi_total": round(monthly_emi_total, 2),
        "loan_burden_percent": loan_burden_percent,
        "savings_total": round(savings_total, 2),
        "mf_current_value": round(mf_current_value, 2),
        "mf_invested_value": round(mf_invested_value, 2),
        "upcoming_reminders": sorted(reminders, key=lambda r: r["due_date"]),
        "insights": insights,
    }


@router.get("/net-worth-trend")
def net_worth_trend(db: Session = Depends(get_db)):
    """
    Approximate net worth trend for the last 6 months, based on savings +
    MF transactions accumulated up to each month-end minus loan outstanding
    estimated at that point in time. This is a simplified estimate intended
    to show general direction, not audited accounting.
    """
    today = date.today()
    points = []
    for i in range(5, -1, -1):
        month_date = (today.replace(day=1) - timedelta(days=1)) if i == 0 else today
        # compute target month/year
        m = today.month - i
        y = today.year
        while m <= 0:
            m += 12
            y -= 1
        month_label = f"{y}-{m:02d}"
        month_end = date(y, m, 28)

        savings = db.query(func.sum(models.SavingsTransaction.amount)).filter(
            models.SavingsTransaction.transaction_date <= month_end
        ).scalar() or 0.0

        mf_invested = db.query(func.sum(models.MFTransaction.amount)).filter(
            models.MFTransaction.transaction_date <= month_end,
            models.MFTransaction.transaction_type != "redemption",
        ).scalar() or 0.0

        liabilities = 0.0
        for item in db.query(models.LoanDue).filter(models.LoanDue.item_type == "loan").all():
            if item.principal and item.tenure_months and item.start_date and item.start_date <= month_end:
                liabilities += outstanding_balance_today(
                    item.principal, item.interest_rate or 0, item.tenure_months, item.start_date
                )

        points.append({
            "month": month_label,
            "net_worth": round(savings + mf_invested - liabilities, 2),
        })
    return points
