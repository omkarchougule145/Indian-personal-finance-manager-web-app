"""
Main FastAPI application entry point.

Run locally with:
    uv run uvicorn app.main:app --reload --port 8000

Interactive API docs available at http://localhost:8000/docs
"""
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.database import Base, engine
from app.routers import auth, income, loans_dues, savings, mutual_funds, expenses, dashboard, export

# Create all tables on startup if they don't already exist.
Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="Indian Personal Finance Manager API",
    description="Local, single-user personal finance tracker for Indian users (₹ INR).",
    version="1.0.0",
)

# Allow the Vite dev server (and a built frontend served separately) to call this API.
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(income.router)
app.include_router(loans_dues.router)
app.include_router(savings.router)
app.include_router(mutual_funds.router)
app.include_router(expenses.router)
app.include_router(expenses.budget_router)
app.include_router(dashboard.router)
app.include_router(export.router)


@app.get("/")
def root():
    return {"message": "Indian Personal Finance Manager API is running. Visit /docs for API documentation."}


@app.get("/api/health")
def health():
    return {"status": "ok"}
