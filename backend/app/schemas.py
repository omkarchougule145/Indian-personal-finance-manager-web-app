"""
Pydantic schemas for request/response validation.

Naming convention: `XCreate` for POST bodies, `XUpdate` for PATCH bodies
(all fields optional), `XOut` for API responses.
"""
from datetime import date, datetime
from typing import Optional, List
from pydantic import BaseModel, Field, field_validator


# ---------- Auth ----------
class PinSetup(BaseModel):
    pin: str = Field(..., min_length=4, max_length=6)
    name: Optional[str] = "Me"


class PinLogin(BaseModel):
    pin: str


class AuthStatus(BaseModel):
    is_setup: bool


# ---------- Income ----------
class IncomeBase(BaseModel):
    source: str
    label: Optional[str] = None
    amount: float
    is_recurring: bool = True
    frequency: str = "monthly"
    date_received: date = Field(default_factory=date.today)
    notes: Optional[str] = None

    @field_validator("amount")
    @classmethod
    def amount_positive(cls, v):
        if v <= 0:
            raise ValueError("Amount must be greater than ₹0")
        return v


class IncomeCreate(IncomeBase):
    pass


class IncomeUpdate(BaseModel):
    source: Optional[str] = None
    label: Optional[str] = None
    amount: Optional[float] = None
    is_recurring: Optional[bool] = None
    frequency: Optional[str] = None
    date_received: Optional[date] = None
    notes: Optional[str] = None


class IncomeOut(IncomeBase):
    id: int
    model_config = {"from_attributes": True}


# ---------- Loans & Dues ----------
class LoanDueBase(BaseModel):
    item_type: str  # loan / due
    category: str
    name: str
    principal: Optional[float] = None
    interest_rate: Optional[float] = None
    tenure_months: Optional[int] = None
    start_date: Optional[date] = None
    outstanding_amount: Optional[float] = None
    due_amount: Optional[float] = None
    due_date: Optional[date] = None
    status: Optional[str] = "pending"
    notes: Optional[str] = None

    @field_validator("item_type")
    @classmethod
    def valid_item_type(cls, v):
        if v not in ("loan", "due"):
            raise ValueError("item_type must be 'loan' or 'due'")
        return v


class LoanDueCreate(LoanDueBase):
    pass


class LoanDueUpdate(BaseModel):
    category: Optional[str] = None
    name: Optional[str] = None
    principal: Optional[float] = None
    interest_rate: Optional[float] = None
    tenure_months: Optional[int] = None
    start_date: Optional[date] = None
    outstanding_amount: Optional[float] = None
    due_amount: Optional[float] = None
    due_date: Optional[date] = None
    status: Optional[str] = None
    notes: Optional[str] = None


class LoanDueOut(LoanDueBase):
    id: int
    emi_amount: Optional[float] = None
    model_config = {"from_attributes": True}


class LoanPaymentCreate(BaseModel):
    amount_paid: float
    payment_date: date = Field(default_factory=date.today)
    notes: Optional[str] = None


class LoanPaymentOut(LoanPaymentCreate):
    id: int
    loan_due_id: int
    principal_component: Optional[float] = None
    interest_component: Optional[float] = None
    model_config = {"from_attributes": True}


class AmortizationRow(BaseModel):
    month_number: int
    payment_date: date
    emi: float
    principal_component: float
    interest_component: float
    balance: float


# ---------- Savings ----------
class SavingsGoalBase(BaseModel):
    name: str
    target_amount: float
    current_amount: float = 0.0
    target_date: Optional[date] = None
    category: str = "general"
    notes: Optional[str] = None

    @field_validator("target_amount")
    @classmethod
    def target_positive(cls, v):
        if v <= 0:
            raise ValueError("Target amount must be greater than ₹0")
        return v


class SavingsGoalCreate(SavingsGoalBase):
    pass


class SavingsGoalUpdate(BaseModel):
    name: Optional[str] = None
    target_amount: Optional[float] = None
    current_amount: Optional[float] = None
    target_date: Optional[date] = None
    category: Optional[str] = None
    notes: Optional[str] = None


class SavingsGoalOut(SavingsGoalBase):
    id: int
    progress_percent: float = 0.0
    model_config = {"from_attributes": True}


class SavingsTransactionCreate(BaseModel):
    amount: float
    transaction_date: date = Field(default_factory=date.today)
    notes: Optional[str] = None


class SavingsTransactionOut(SavingsTransactionCreate):
    id: int
    goal_id: int
    model_config = {"from_attributes": True}


# ---------- Mutual Funds ----------
class MutualFundBase(BaseModel):
    fund_name: str
    folio_number: Optional[str] = None
    fund_type: str = "equity"
    current_value: float = 0.0


class MutualFundCreate(MutualFundBase):
    pass


class MutualFundUpdate(BaseModel):
    fund_name: Optional[str] = None
    folio_number: Optional[str] = None
    fund_type: Optional[str] = None
    current_value: Optional[float] = None


class MutualFundOut(MutualFundBase):
    id: int
    invested_amount: float = 0.0
    gain_loss: float = 0.0
    gain_loss_percent: float = 0.0
    model_config = {"from_attributes": True}


class MFTransactionCreate(BaseModel):
    transaction_type: str = "sip"
    amount: float
    units: Optional[float] = None
    nav: Optional[float] = None
    transaction_date: date = Field(default_factory=date.today)


class MFTransactionOut(MFTransactionCreate):
    id: int
    fund_id: int
    model_config = {"from_attributes": True}


# ---------- Budgets & Expenses ----------
class BudgetCreate(BaseModel):
    category: str
    month: str  # YYYY-MM
    limit_amount: float


class BudgetOut(BudgetCreate):
    id: int
    model_config = {"from_attributes": True}


class ExpenseCreate(BaseModel):
    category: str
    amount: float
    expense_date: date = Field(default_factory=date.today)
    notes: Optional[str] = None


class ExpenseOut(ExpenseCreate):
    id: int
    model_config = {"from_attributes": True}


# ---------- Dashboard ----------
class DashboardSummary(BaseModel):
    net_worth: float
    total_assets: float
    total_liabilities: float
    monthly_income: float
    monthly_expenses: float
    monthly_emi_total: float
    loan_burden_percent: float
    savings_total: float
    mf_current_value: float
    mf_invested_value: float
    upcoming_reminders: List[dict]
    insights: List[str]
