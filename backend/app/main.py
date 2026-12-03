"""
Головний модуль REST API туристичної агенції TRAVEL GO (FastAPI).
"""

from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.db import close_db_pool, init_db_pool
from app.routers import analytics, bookings, crm, tours


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db_pool()
    yield
    close_db_pool()


app = FastAPI(
    title="TRAVEL GO — API автоматизації турагенції та DWH-аналітики",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(tours.router)
app.include_router(bookings.router)
app.include_router(crm.router)
app.include_router(analytics.router)


@app.get("/api/health")
def health_check():
    return {"status": "ok", "service": "TRAVEL GO Backend"}