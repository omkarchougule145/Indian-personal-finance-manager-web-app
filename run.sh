#!/usr/bin/env bash
# Launches both the backend (FastAPI) and frontend (React/Vite) dev servers.
#
# Usage:
#   ./run.sh
#
# Requires: uv (https://docs.astral.sh/uv/) and Node.js/npm installed.

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

echo "🚀 Starting Indian Personal Finance Manager..."
echo ""

# ---- Backend ----
echo "📦 Setting up backend (uv sync)..."
cd "$SCRIPT_DIR/backend"
uv sync
echo "▶️  Starting backend on http://localhost:8000 ..."
uv run uvicorn app.main:app --reload --port 8000 &
BACKEND_PID=$!

# ---- Frontend ----
cd "$SCRIPT_DIR/frontend"
if [ ! -d "node_modules" ]; then
  echo "📦 Installing frontend dependencies (npm install)..."
  npm install
fi
echo "▶️  Starting frontend on http://localhost:5173 ..."
npm run dev &
FRONTEND_PID=$!

echo ""
echo "✅ Both servers are starting up."
echo "   Backend API:  http://localhost:8000/docs"
echo "   Frontend App: http://localhost:5173"
echo ""
echo "Press Ctrl+C to stop both servers."

trap "echo '🛑 Stopping servers...'; kill $BACKEND_PID $FRONTEND_PID 2>/dev/null" EXIT
wait
