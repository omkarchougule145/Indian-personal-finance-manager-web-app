"""
SQLAlchemy ORM models — one class per database table.

Tables: users, income, loans_dues, loan_payments, savings_goals,
savings_transactions, mutual_funds, mf_transactions, budgets, expenses.

All money columns store plain rupee amounts as Float (e.g. 150000.0 = ₹1,50,000).
"""
from datetime import datetime, date

from sqlalchemy import (
    Column, Integer, String, Float, Boolean, Date, DateTime, ForeignKey, Text
)
from sqlalchemy.orm import relationship

from app.database import Base


class User(Base):
    """Single local user, protected by a PIN (hashed). No cloud sync."""
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, default="Me")
    pin_hash = Column(String, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)


class Income(Base):
    """Income entries — salary, freelance, business, rental, interest, other."""
    __tablename__ = "income"

    id = Column(Integer, primary_key=True, index=True)
    source = Column(String, nullable=False)  # salary/freelance/business/rental/interest/other
    label = Column(String, nullable=True)     # e.g. "Infosys Salary"
    amount = Column(Float, nullable=False)
    is_recurring = Column(Boolean, default=True)
    frequency = Column(String, default="monthly")  # monthly/quarterly/yearly/one-time
    date_received = Column(Date, default=date.today)
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)


class LoanDue(Base):
    """
    Merged Loans & Dues table.

    item_type = 'loan' -> home/car/personal/education loan with EMI
    item_type = 'due'  -> simple due like credit card bill / utility bill
    """
    __tablename__ = "loans_dues"

    id = Column(Integer, primary_key=True, index=True)
    item_type = Column(String, nullable=False)  # 'loan' or 'due'
    category = Column(String, nullable=False)   # home/car/personal/education/credit_card/bill/other
    name = Column(String, nullable=False)        # e.g. "HDFC Home Loan"

    # Loan-specific fields (null for simple dues)
    principal = Column(Float, nullable=True)
    interest_rate = Column(Float, nullable=True)  # annual %, e.g. 8.5
    tenure_months = Column(Integer, nullable=True)
    emi_amount = Column(Float, nullable=True)
    start_date = Column(Date, nullable=True)
    outstanding_amount = Column(Float, nullable=True)

    # Due-specific fields (null for loans)
    due_amount = Column(Float, nullable=True)
    due_date = Column(Date, nullable=True)
    status = Column(String, default="pending")  # pending/paid/overdue

    notes = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    payments = relationship("LoanPayment", back_populates="loan", cascade="all, delete-orphan")


class LoanPayment(Base):
    """Individual EMI / due payments logged against a loan or due."""
    __tablename__ = "loan_payments"

    id = Column(Integer, primary_key=True, index=True)
    loan_due_id = Column(Integer, ForeignKey("loans_dues.id"), nullable=False)
    amount_paid = Column(Float, nullable=False)
    payment_date = Column(Date, default=date.today)
    principal_component = Column(Float, nullable=True)
    interest_component = Column(Float, nullable=True)
    notes = Column(Text, nullable=True)

    loan = relationship("LoanDue", back_populates="payments")


class SavingsGoal(Base):
    """Goal based savings — e.g. Emergency Fund, Vacation, House Downpayment."""
    __tablename__ = "savings_goals"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    target_amount = Column(Float, nullable=False)
    current_amount = Column(Float, default=0.0)
    target_date = Column(Date, nullable=True)
    category = Column(String, default="general")  # emergency/travel/house/education/general
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    transactions = relationship(
        "SavingsTransaction", back_populates="goal", cascade="all, delete-orphan"
    )


class SavingsTransaction(Base):
    """Deposits/withdrawals against a savings goal."""
    __tablename__ = "savings_transactions"

    id = Column(Integer, primary_key=True, index=True)
    goal_id = Column(Integer, ForeignKey("savings_goals.id"), nullable=False)
    amount = Column(Float, nullable=False)  # positive = deposit, negative = withdrawal
    transaction_date = Column(Date, default=date.today)
    notes = Column(Text, nullable=True)

    goal = relationship("SavingsGoal", back_populates="transactions")


class MutualFund(Base):
    """A mutual fund folio the user invests in (via SIP and/or lump sum)."""
    __tablename__ = "mutual_funds"

    id = Column(Integer, primary_key=True, index=True)
    fund_name = Column(String, nullable=False)
    folio_number = Column(String, nullable=True)
    fund_type = Column(String, default="equity")  # equity/debt/hybrid/index/elss
    current_value = Column(Float, default=0.0)  # latest known market value (user updates)
    created_at = Column(DateTime, default=datetime.utcnow)

    transactions = relationship(
        "MFTransaction", back_populates="fund", cascade="all, delete-orphan"
    )


class MFTransaction(Base):
    """SIP or lump-sum investment transactions for a mutual fund."""
    __tablename__ = "mf_transactions"

    id = Column(Integer, primary_key=True, index=True)
    fund_id = Column(Integer, ForeignKey("mutual_funds.id"), nullable=False)
    transaction_type = Column(String, default="sip")  # sip/lumpsum/redemption
    amount = Column(Float, nullable=False)
    units = Column(Float, nullable=True)
    nav = Column(Float, nullable=True)
    transaction_date = Column(Date, default=date.today)

    fund = relationship("MutualFund", back_populates="transactions")


class Budget(Base):
    """Monthly budget per category, used for budget vs actual comparison."""
    __tablename__ = "budgets"

    id = Column(Integer, primary_key=True, index=True)
    category = Column(String, nullable=False)
    month = Column(String, nullable=False)  # format YYYY-MM
    limit_amount = Column(Float, nullable=False)


class Expense(Base):
    """Simple day-to-day expense log used for spending trend + budget tracking."""
    __tablename__ = "expenses"

    id = Column(Integer, primary_key=True, index=True)
    category = Column(String, nullable=False)  # food/travel/rent/utilities/shopping/health/other
    amount = Column(Float, nullable=False)
    expense_date = Column(Date, default=date.today)
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
