"""
EMI (Equated Monthly Installment) calculation utilities.

Standard reducing-balance EMI formula:
    EMI = P * r * (1+r)^n / ((1+r)^n - 1)
where:
    P = principal loan amount
    r = monthly interest rate (annual_rate / 12 / 100)
    n = tenure in months
"""
from datetime import date
from dateutil.relativedelta import relativedelta
from typing import List


def calculate_emi(principal: float, annual_rate: float, tenure_months: int) -> float:
    """Return the monthly EMI amount, rounded to 2 decimals."""
    if principal <= 0 or tenure_months <= 0:
        return 0.0
    if annual_rate == 0:
        return round(principal / tenure_months, 2)

    r = annual_rate / 12 / 100
    factor = (1 + r) ** tenure_months
    emi = principal * r * factor / (factor - 1)
    return round(emi, 2)


def generate_amortization_schedule(
    principal: float,
    annual_rate: float,
    tenure_months: int,
    start_date: date,
) -> List[dict]:
    """
    Return a full month-by-month amortization schedule as a list of dicts:
    month_number, payment_date, emi, principal_component, interest_component, balance
    """
    schedule = []
    if principal <= 0 or tenure_months <= 0:
        return schedule

    emi = calculate_emi(principal, annual_rate, tenure_months)
    r = annual_rate / 12 / 100
    balance = principal

    for month in range(1, tenure_months + 1):
        interest_component = round(balance * r, 2) if annual_rate > 0 else 0.0
        principal_component = round(emi - interest_component, 2)

        # Last installment: clean up rounding drift so balance hits exactly 0
        if month == tenure_months:
            principal_component = round(balance, 2)
            emi_final = round(principal_component + interest_component, 2)
            balance = 0.0
            schedule.append({
                "month_number": month,
                "payment_date": start_date + relativedelta(months=month - 1),
                "emi": emi_final,
                "principal_component": principal_component,
                "interest_component": interest_component,
                "balance": balance,
            })
            break

        balance = round(balance - principal_component, 2)
        schedule.append({
            "month_number": month,
            "payment_date": start_date + relativedelta(months=month - 1),
            "emi": emi,
            "principal_component": principal_component,
            "interest_component": interest_component,
            "balance": max(balance, 0.0),
        })

    return schedule


def outstanding_balance_today(
    principal: float, annual_rate: float, tenure_months: int, start_date: date
) -> float:
    """Estimate current outstanding principal based on months elapsed since start_date."""
    schedule = generate_amortization_schedule(principal, annual_rate, tenure_months, start_date)
    if not schedule:
        return 0.0

    today = date.today()
    elapsed = (today.year - start_date.year) * 12 + (today.month - start_date.month)
    elapsed = max(0, min(elapsed, len(schedule)))

    if elapsed == 0:
        return principal
    if elapsed >= len(schedule):
        return 0.0
    return schedule[elapsed - 1]["balance"]
