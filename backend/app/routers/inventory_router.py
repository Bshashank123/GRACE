import datetime
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy import func
from ..database import get_db
from ..models import Item, Batch, ConsumptionLog, Vendor, Order, Employee
from ..schemas import (
    LogCreate, LogResponse, InventoryItemHistory, ExpectedOrderCreate,
    ItemCreate, MinThresholdUpdate
)
from ..services.inventory_service import (
    log_stock_event, get_inventory_history, register_expected_order,
    update_min_threshold, create_new_item
)

router = APIRouter(prefix="", tags=["Inventory"])

@router.post("/items")
def add_new_item(payload: ItemCreate, db: Session = Depends(get_db)):
    try:
        item = create_new_item(
            db=db,
            item_id=payload.id,
            name=payload.name,
            unit=payload.unit,
            category=payload.category,
            min_threshold=payload.min_threshold
        )
        return {"status": "success", "item_id": item.id, "name": item.name}
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))

@router.put("/items/{item_id}/threshold")
def set_item_threshold(item_id: str, payload: MinThresholdUpdate, db: Session = Depends(get_db)):
    try:
        item = update_min_threshold(db, item_id, payload.min_threshold)
        return {"status": "success", "item_id": item.id, "min_threshold": item.min_threshold}
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(e))

@router.put("/items/{item_id}")
def update_item(item_id: str, payload: dict, db: Session = Depends(get_db)):
    item = db.query(Item).filter(Item.id == item_id).first()
    if not item:
        raise HTTPException(status_code=404, detail=f"Item '{item_id}' not found.")
    if "name" in payload:
        item.name = payload["name"]
    if "unit" in payload:
        item.unit = payload["unit"]
    if "category" in payload:
        item.category = payload["category"]
    if "min_threshold" in payload:
        item.min_threshold = float(payload["min_threshold"])
    db.commit()
    db.refresh(item)
    return {"status": "success", "item_id": item.id, "name": item.name, "unit": item.unit, "category": item.category, "min_threshold": item.min_threshold}

@router.delete("/items/{item_id}")
def delete_item(item_id: str, db: Session = Depends(get_db)):
    item = db.query(Item).filter(Item.id == item_id).first()
    if not item:
        raise HTTPException(status_code=404, detail=f"Item '{item_id}' not found.")
    # Delete related batches and consumption logs first
    from ..models import Batch, ConsumptionLog
    db.query(ConsumptionLog).filter(ConsumptionLog.item_id == item_id).delete()
    db.query(Batch).filter(Batch.item_id == item_id).delete()
    db.delete(item)
    db.commit()
    return {"status": "success", "item_id": item_id, "message": f"Item '{item_id}' and all related data deleted."}

@router.post("/logs", response_model=LogResponse)
def create_log(payload: LogCreate, db: Session = Depends(get_db)):
    try:
        log_id, timestamp = log_stock_event(
            db=db,
            item_id=payload.item_id,
            employee_id=payload.employee_id,
            action_type=payload.action_type,
            quantity=payload.quantity,
            batch_expiry_date=payload.batch_expiry_date,
            note=payload.note
        )

        # Auto-reorder trigger logic
        if payload.action_type in ["used", "wasted"]:
            inv_data = get_inventory_history(db, payload.item_id)
            if inv_data["current_stock"] <= inv_data["min_threshold"]:
                # Check if there's already a pending order for this item
                from ..models import Order
                existing_order = db.query(Order).filter(
                    Order.item_id == payload.item_id, 
                    Order.status == "pending"
                ).first()
                if not existing_order:
                    # Trigger auto-reorder!
                    from .procurement_router import execute_procurement_trigger
                    try:
                        execute_procurement_trigger(payload.item_id, db)
                    except Exception as e:
                        print(f"[Auto-Reorder Error] {e}")

        return {
            "log_id": log_id,
            "status": "success",
            "item_id": payload.item_id,
            "quantity": payload.quantity,
            "action_type": payload.action_type,
            "timestamp": timestamp
        }
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))

@router.get("/inventory/{item_id}/history", response_model=InventoryItemHistory)
def get_item_history(item_id: str, db: Session = Depends(get_db)):
    try:
        data = get_inventory_history(db, item_id)
        return data
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(e))

@router.get("/items")
def list_items(db: Session = Depends(get_db)):
    items = db.query(Item).all()
    result = []
    for item in items:
        history = get_inventory_history(db, item.id)
        result.append(history)
    return result

@router.get("/vendors")
def list_vendors(db: Session = Depends(get_db)):
    vendors = db.query(Vendor).all()
    return [
        {
            "vendor_id": v.id,
            "name": v.name,
            "discord_channel": v.discord_channel_name or "#vendor-channel",
            "distance_km": v.distance_km,
            "vehicle_type": v.vehicle_type,
            "emission_factor": v.emission_factor,
            "avg_speed_kmh": v.avg_speed_kmh
        }
        for v in vendors
    ]

@router.put("/vendors/{vendor_id}/channel")
def update_vendor_channel(vendor_id: str, discord_channel_id: str, db: Session = Depends(get_db)):
    vendor = db.query(Vendor).filter(Vendor.id == vendor_id).first()
    if not vendor:
        raise HTTPException(status_code=404, detail=f"Vendor '{vendor_id}' not found.")
    vendor.discord_channel_id = discord_channel_id
    db.commit()
    return {"status": "success", "vendor_id": vendor_id, "discord_channel_id": discord_channel_id}

@router.put("/vendors/{vendor_id}")
def update_vendor(vendor_id: str, payload: dict, db: Session = Depends(get_db)):
    vendor = db.query(Vendor).filter(Vendor.id == vendor_id).first()
    if not vendor:
        raise HTTPException(status_code=404, detail=f"Vendor '{vendor_id}' not found.")
    if "distance_km" in payload:
        vendor.distance_km = float(payload["distance_km"])
    if "vehicle_type" in payload:
        vendor.vehicle_type = payload["vehicle_type"]
    if "emission_factor" in payload:
        vendor.emission_factor = float(payload["emission_factor"])
    if "avg_speed_kmh" in payload:
        vendor.avg_speed_kmh = float(payload["avg_speed_kmh"])
    if "name" in payload:
        vendor.name = payload["name"]
    db.commit()
    db.refresh(vendor)
    return {
        "status": "success",
        "vendor_id": vendor.id,
        "name": vendor.name,
        "distance_km": vendor.distance_km,
        "vehicle_type": vendor.vehicle_type,
        "emission_factor": vendor.emission_factor,
        "avg_speed_kmh": vendor.avg_speed_kmh
    }

@router.post("/orders/expected")
def post_expected_order(payload: ExpectedOrderCreate, db: Session = Depends(get_db)):
    order = register_expected_order(
        db=db,
        item_id=payload.item_id,
        vendor_id=payload.vendor_id,
        quantity=payload.quantity,
        expected_delivery=payload.expected_delivery
    )
    return {"order_id": order.id, "status": order.status}

@router.get("/dashboard/summary")
def get_dashboard_summary(db: Session = Depends(get_db)):
    # 1. Items near expiry (< 3 days out)
    today = datetime.date.today()
    threshold = today + datetime.timedelta(days=3)

    expiring_batches = (
        db.query(Batch)
        .filter(Batch.status == "active", Batch.quantity > 0, Batch.expiry_date <= threshold)
        .all()
    )

    items_near_expiry = []
    for b in expiring_batches:
        item = db.query(Item).filter(Item.id == b.item_id).first()
        days_left = (b.expiry_date - today).days
        items_near_expiry.append({
            "batch_id": b.id,
            "item_id": b.item_id,
            "name": item.name if item else "Unknown",
            "quantity": b.quantity,
            "unit": item.unit if item else "units",
            "days_left": days_left,
            "expiry_date": b.expiry_date.strftime("%Y-%m-%d")
        })

    # 2. Pending orders count
    pending_count = db.query(Order).filter(Order.status == "pending").count()

    # 3. Monthly waste in kg
    month_start = datetime.datetime.utcnow() - datetime.timedelta(days=30)
    wasted_sum = (
        db.query(func.sum(ConsumptionLog.quantity))
        .filter(ConsumptionLog.action_type == "wasted", ConsumptionLog.logged_at >= month_start)
        .scalar()
    ) or 0.0

    # 4. Carbon saved metric (estimated vs baseline unoptimized multi-trip deliveries)
    confirmed_orders = db.query(Order).filter(Order.status == "confirmed").all()
    total_emissions = sum(o.emissions_kg or 2.5 for o in confirmed_orders)
    baseline_unoptimized = total_emissions * 1.45  # 45% reduction benchmark
    carbon_saved = max(0.0, baseline_unoptimized - total_emissions)

    # 5. Food rescued metrics (FRA agent actions)
    from ..models import RescueAction
    rescue_actions = db.query(RescueAction).filter(RescueAction.created_at >= month_start).all()
    rescued_sum = sum(ra.quantity for ra in rescue_actions)
    meals_saved = round(rescued_sum * 2.0, 1)

    return {
        "items_near_expiry": items_near_expiry,
        "pending_orders_count": pending_count,
        "carbon_saved_kg_month": round(carbon_saved, 2),
        "waste_kg_month": round(wasted_sum, 2),
        "food_rescued_kg_month": round(rescued_sum, 2),
        "meals_saved_month": meals_saved
    }

