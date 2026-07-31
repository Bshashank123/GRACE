from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from ..database import get_db
from ..schemas import ForecastRequest, ForecastResponse
from ..services.forecasting_service import generate_forecast, compute_baseline, compute_reorder_qty
from ..services.inventory_service import get_inventory_history

router = APIRouter(prefix="", tags=["Demand Forecasting Agent (DFA)"])

@router.post("/forecast/{item_id}", response_model=ForecastResponse)
def get_forecast(item_id: str, payload: ForecastRequest = None, db: Session = Depends(get_db)):
    # Dual-mode endpoint: if payload is passed directly, use payload. If not, lookup from DB!
    if payload and payload.consumption_history:
        history = [c.dict() for c in payload.consumption_history]
        stock = payload.current_stock
        batches = [b.dict() for b in payload.batches]
        days_cycle = payload.days_until_next_cycle
    else:
        try:
            db_data = get_inventory_history(db, item_id)
            history = db_data["consumption"]
            stock = db_data["current_stock"]
            batches = db_data["batches"]
            days_cycle = 2
        except Exception as e:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Could not load data for item '{item_id}': {str(e)}")

    if not history:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="consumption_history is empty or missing. Cannot calculate forecast with zero history."
        )

    try:
        res = generate_forecast(
            item_id=item_id,
            consumption_history=history,
            current_stock=stock,
            batches=batches,
            days_until_next_cycle=days_cycle
        )
        return res
    except ValueError as val_err:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(val_err))
