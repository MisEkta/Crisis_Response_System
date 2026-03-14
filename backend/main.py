import os
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from dotenv import load_dotenv

load_dotenv()

from routers import incidents, dispatch, status

app = FastAPI(
    title="Crisis Response Coordinator API",
    description="AI-powered emergency dispatch system with autonomous agents",
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc"
)

# CORS — allow frontend to communicate
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register routers (microservice-style, each router = a service)
app.include_router(incidents.router)
app.include_router(dispatch.router)
app.include_router(status.router)


@app.get("/")
async def root():
    return {
        "service": "Crisis Response Coordinator",
        "version": "1.0.0",
        "team": "QuadCoders",
        "agents": ["Dispatcher", "Resource", "Routing", "Replanning"],
        "docs": "/docs"
    }
