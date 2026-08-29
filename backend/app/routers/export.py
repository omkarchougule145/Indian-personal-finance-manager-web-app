"""
Export & backup endpoints.

- /api/export/json  -> full data backup as JSON (for restore / safekeeping)
- /api/export/csv/{table} -> a single table as CSV
- /api/export/excel -> a multi-sheet Excel workbook report
- /api/export/pdf   -> a simple PDF summary report
"""
import csv
import io
import json
from datetime import date, datetime

from fastapi import APIRouter, Depends
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
from sqlalchemy import inspect

from app.database import get_db
from app import models
from app.routers.dashboard import summary as dashboard_summary
from app.utils.formatting import format_inr

router = APIRouter(prefix="/api/export", tags=["export"])

TABLES = {
    "income": models.Income,
    "loans_dues": models.LoanDue,
    "loan_payments": models.LoanPayment,
    "savings_goals": models.SavingsGoal,
    "savings_transactions": models.SavingsTransaction,
    "mutual_funds": models.MutualFund,
    "mf_transactions": models.MFTransaction,
    "budgets": models.Budget,
    "expenses": models.Expense,
}


def _row_to_dict(row):
    d = {}
    for col in inspect(row).mapper.column_attrs:
        val = getattr(row, col.key)
        if isinstance(val, (date, datetime)):
            val = val.isoformat()
        d[col.key] = val
    return d


@router.get("/json")
def export_json(db: Session = Depends(get_db)):
    """Full backup of all financial data as a single JSON file."""
    data = {name: [_row_to_dict(r) for r in db.query(model).all()] for name, model in TABLES.items()}
    buf = io.BytesIO(json.dumps(data, indent=2, ensure_ascii=False).encode("utf-8"))
    filename = f"finance-backup-{date.today().isoformat()}.json"
    return StreamingResponse(
        buf, media_type="application/json",
        headers={"Content-Disposition": f"attachment; filename={filename}"},
    )


@router.get("/csv/{table_name}")
def export_csv(table_name: str, db: Session = Depends(get_db)):
    model = TABLES.get(table_name)
    if not model:
        return {"error": f"Unknown table '{table_name}'. Valid options: {list(TABLES.keys())}"}
    rows = [_row_to_dict(r) for r in db.query(model).all()]
    buf = io.StringIO()
    if rows:
        writer = csv.DictWriter(buf, fieldnames=rows[0].keys())
        writer.writeheader()
        writer.writerows(rows)
    else:
        buf.write("No data\n")
    byte_buf = io.BytesIO(buf.getvalue().encode("utf-8"))
    filename = f"{table_name}-{date.today().isoformat()}.csv"
    return StreamingResponse(
        byte_buf, media_type="text/csv",
        headers={"Content-Disposition": f"attachment; filename={filename}"},
    )


@router.get("/excel")
def export_excel(db: Session = Depends(get_db)):
    """A multi-sheet Excel workbook with every module as its own sheet."""
    from openpyxl import Workbook
    from openpyxl.styles import Font

    wb = Workbook()
    wb.remove(wb.active)

    for name, model in TABLES.items():
        ws = wb.create_sheet(title=name[:31])
        rows = [_row_to_dict(r) for r in db.query(model).all()]
        if rows:
            headers = list(rows[0].keys())
            ws.append(headers)
            for cell in ws[1]:
                cell.font = Font(bold=True)
            for r in rows:
                ws.append([r[h] for h in headers])
        else:
            ws.append(["No data"])

    buf = io.BytesIO()
    wb.save(buf)
    buf.seek(0)
    filename = f"finance-report-{date.today().isoformat()}.xlsx"
    return StreamingResponse(
        buf, media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f"attachment; filename={filename}"},
    )


@router.get("/pdf")
def export_pdf(db: Session = Depends(get_db)):
    """A simple one-page PDF summary report (net worth, income, loans, savings, MF)."""
    from reportlab.lib.pagesizes import A4
    from reportlab.lib.units import cm
    from reportlab.pdfgen import canvas

    data = dashboard_summary(db)  # reuse dashboard aggregation logic

    buf = io.BytesIO()
    c = canvas.Canvas(buf, pagesize=A4)
    width, height = A4
    y = height - 2 * cm

    c.setFont("Helvetica-Bold", 18)
    c.drawString(2 * cm, y, "Personal Finance Summary Report")
    y -= 0.7 * cm
    c.setFont("Helvetica", 10)
    c.drawString(2 * cm, y, f"Generated on: {date.today().strftime('%d %b %Y')}")
    y -= 1.2 * cm

    def line(label, value):
        nonlocal y
        c.setFont("Helvetica-Bold", 11)
        c.drawString(2 * cm, y, label)
        c.setFont("Helvetica", 11)
        c.drawRightString(width - 2 * cm, y, value)
        y -= 0.65 * cm

    c.setFont("Helvetica-Bold", 13)
    c.drawString(2 * cm, y, "Overview")
    y -= 0.8 * cm

    line("Net Worth", format_inr(data["net_worth"]))
    line("Total Assets", format_inr(data["total_assets"]))
    line("Total Liabilities", format_inr(data["total_liabilities"]))
    line("Monthly Income", format_inr(data["monthly_income"]))
    line("Monthly Expenses", format_inr(data["monthly_expenses"]))
    line("Monthly EMI Total", format_inr(data["monthly_emi_total"]))
    line("Loan Burden %", f"{data['loan_burden_percent']}%")
    line("Total Savings", format_inr(data["savings_total"]))
    line("Mutual Fund Current Value", format_inr(data["mf_current_value"]))
    line("Mutual Fund Invested Value", format_inr(data["mf_invested_value"]))

    y -= 0.5 * cm
    c.setFont("Helvetica-Bold", 13)
    c.drawString(2 * cm, y, "Insights")
    y -= 0.8 * cm
    c.setFont("Helvetica", 10)
    for insight in data["insights"]:
        clean = insight.encode("latin-1", "ignore").decode("latin-1")
        c.drawString(2 * cm, y, f"- {clean}")
        y -= 0.55 * cm

    c.showPage()
    c.save()
    buf.seek(0)
    filename = f"finance-summary-{date.today().isoformat()}.pdf"
    return StreamingResponse(
        buf, media_type="application/pdf",
        headers={"Content-Disposition": f"attachment; filename={filename}"},
    )
