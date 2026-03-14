#!/bin/bash
# Crisis Response Coordinator — Start Script
# QuadCoders | Agentic AI Hackathon

echo ""
echo "╔══════════════════════════════════════════════╗"
echo "║     CRISIS RESPONSE COORDINATOR v1.0         ║"
echo "║     QuadCoders — Agentic AI Hackathon         ║"
echo "╚══════════════════════════════════════════════╝"
echo ""

# Check for .env
if [ ! -f backend/.env ]; then
  echo "⚠️  No .env found. Copying from .env.example..."
  cp backend/.env.example backend/.env
  echo "👉  Edit backend/.env and add your OPENAI_API_KEY"
  echo ""
fi

echo "📦 Installing backend dependencies..."
cd backend
pip install -r requirements.txt -q

echo ""
echo "🚀 Starting FastAPI backend on http://localhost:8000"
echo "📖 API Docs: http://localhost:8000/docs"
echo ""
echo "🖥️  Open frontend/index.html in your browser"
echo "   (or: python -m http.server 3000 inside frontend/)"
echo ""

uvicorn main:app --reload --host 0.0.0.0 --port 8000
