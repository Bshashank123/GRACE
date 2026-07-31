from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List, Dict, Any

from ..database import get_db
from ..schemas import RescueScanResponse, RescueActionCreate, RescueActionSchema, RescueStatsResponse
from ..services.rescue_service import (
    scan_expiring_inventory,
    execute_rescue_action,
    get_rescue_stats,
    get_historical_rescue_actions
)

router = APIRouter(prefix="/rescue", tags=["FRA - Food Rescue Agent"])

@router.get("/scan", response_model=RescueScanResponse)
@router.post("/scan", response_model=RescueScanResponse)
def scan_rescue_items(db: Session = Depends(get_db)):
    """
    Scans active inventory for batches expiring within 3 days and generates AI rescue suggestions.
    """
    try:
        return scan_expiring_inventory(db)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/action", response_model=RescueActionSchema)
def create_rescue_action(payload: RescueActionCreate, db: Session = Depends(get_db)):
    """
    Executes a food rescue action (put on special, donate to food bank, kitchen prep).
    """
    try:
        res = execute_rescue_action(db, payload.dict())
        return res
    except ValueError as ve:
        raise HTTPException(status_code=400, detail=str(ve))
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/actions", response_model=List[RescueActionSchema])
def list_rescue_actions(db: Session = Depends(get_db)):
    """
    Returns historical audit log of all completed food rescue actions.
    """
    try:
        return get_historical_rescue_actions(db)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/stats", response_model=RescueStatsResponse)
def get_rescue_analytics(db: Session = Depends(get_db)):
    """
    Returns overall food rescue impact analytics (rescued weight, meals saved, methane CO2e prevented, $ saved).
    """
    try:
        return get_rescue_stats(db)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
