from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from dotenv import load_dotenv

load_dotenv()

from .database import engine, Base
from .routers import inventory_router, forecast_router, logistics_router, procurement_router, rescue_router
from .seed import seed_database

# Create DB tables
Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="GRACE API",
    description="Green Restaurant Agentic Carbon Engine — Multi-Agent System for Carbon-Aware Inventory & Procurement",
    version="1.1.0"
)

# CORS configuration for frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mount Routers
app.include_router(inventory_router.router)
app.include_router(forecast_router.router)
app.include_router(logistics_router.router)
app.include_router(procurement_router.router)
app.include_router(rescue_router.router)

@app.on_event("startup")
def on_startup():
    print("GRACE Backend Services Started successfully.")
    try:
        seed_database()
    except Exception as e:
        print(f"Startup seeding check: {e}")

@app.get("/")
def root():
    return {
        "system": "GRACE Multi-Agent System",
        "status": "online",
        "agents": {
            "IMA": "Inventory Management Agent (Port 8000 / DB)",
            "DFA": "Demand Forecasting Agent (Port 8000 / POST /forecast/{id})",
            "CELA": "Carbon & Logistics Agent (Port 8000 / POST /logistics/score)",
            "PVA": "Procurement Vendor Agent (Port 8000 / LangGraph + Discord)",
            "FRA": "Food Rescue Agent (Port 8000 / GET /rescue/scan & POST /rescue/action)"
        },
        "docs": "/docs"
    }

