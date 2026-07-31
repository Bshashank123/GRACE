import datetime
from sqlalchemy.orm import Session
from sqlalchemy import func
from ..models import Item, Batch, ConsumptionLog, Order, Vendor, Employee

def log_stock_event(db: Session, item_id: str, employee_id: str, action_type: str, quantity: float, batch_expiry_date: str = None, note: str = None, vendor_id: str = None):
    item = db.query(Item).filter(Item.id == item_id).first()
    if not item:
        raise ValueError(f"Item with id '{item_id}' not found.")

    if action_type == "received":
        if not batch_expiry_date:
            # Default expiry 7 days out if not specified
            exp_date = datetime.date.today() + datetime.timedelta(days=7)
        else:
            exp_date = datetime.datetime.strptime(batch_expiry_date, "%Y-%m-%d").date()

        batch = Batch(
            item_id=item_id,
            quantity=quantity,
            expiry_date=exp_date,
            received_date=datetime.date.today(),
            vendor_id=vendor_id,
            status="active"
        )
        db.add(batch)
        db.flush()

        log_entry = ConsumptionLog(
            item_id=item_id,
            batch_id=batch.id,
            employee_id=employee_id,
            action_type="received",
            quantity=quantity,
            note=note or f"Received new batch expiring on {exp_date}" + (f" from vendor {vendor_id}" if vendor_id else "")
        )
        db.add(log_entry)
        db.commit()
        return log_entry.id, log_entry.logged_at.isoformat()

    elif action_type in ["used", "wasted"]:
        # FEFO logic: deduct from active batches ordered by earliest expiry_date first
        active_batches = (
            db.query(Batch)
            .filter(Batch.item_id == item_id, Batch.status == "active", Batch.quantity > 0)
            .order_by(Batch.expiry_date.asc())
            .all()
        )

        remaining_to_deduct = quantity
        last_touched_batch_id = None
        actually_deducted = 0.0

        for batch in active_batches:
            if remaining_to_deduct <= 0:
                break

            if batch.quantity <= remaining_to_deduct:
                remaining_to_deduct -= batch.quantity
                actually_deducted += batch.quantity
                batch.quantity = 0
                batch.status = "depleted"
                last_touched_batch_id = batch.id
            else:
                batch.quantity -= remaining_to_deduct
                actually_deducted += remaining_to_deduct
                remaining_to_deduct = 0
                last_touched_batch_id = batch.id

        # Flag stock deficit if active batches were insufficient
        log_note = note or ""
        if remaining_to_deduct > 0:
            deficit_warning = f" [Note: Insufficient stock. Requested {quantity}, but only {actually_deducted} available in active batches]"
            log_note += deficit_warning

        log_entry = ConsumptionLog(
            item_id=item_id,
            batch_id=last_touched_batch_id,
            employee_id=employee_id,
            action_type=action_type,
            quantity=quantity,
            note=log_note.strip()
        )
        db.add(log_entry)
        db.commit()
        return log_entry.id, log_entry.logged_at.isoformat()

    else:
        raise ValueError(f"Invalid action_type: '{action_type}'")

def get_inventory_history(db: Session, item_id: str):
    item = db.query(Item).filter(Item.id == item_id).first()
    if not item:
        raise ValueError(f"Item '{item_id}' not found.")

    # Calculate current stock from active batches
    active_batches = (
        db.query(Batch)
        .filter(Batch.item_id == item_id, Batch.status == "active", Batch.quantity > 0)
        .order_by(Batch.expiry_date.asc())
        .all()
    )

    current_stock = sum(b.quantity for b in active_batches)

    # Aggregate consumption logs by day for past 30 days
    cutoff_date = datetime.datetime.utcnow() - datetime.timedelta(days=30)
    logs = (
        db.query(ConsumptionLog)
        .filter(ConsumptionLog.item_id == item_id, ConsumptionLog.logged_at >= cutoff_date)
        .order_by(ConsumptionLog.logged_at.asc())
        .all()
    )

    daily_map = {}
    for log in logs:
        day_str = log.logged_at.strftime("%Y-%m-%d")
        if day_str not in daily_map:
            daily_map[day_str] = {"used": 0.0, "wasted": 0.0}

        if log.action_type == "used":
            daily_map[day_str]["used"] += log.quantity
        elif log.action_type == "wasted":
            daily_map[day_str]["wasted"] += log.quantity

    consumption_list = [
        {"date": day, "used": round(data["used"], 2), "wasted": round(data["wasted"], 2)}
        for day, data in sorted(daily_map.items())
    ]

    batch_list = [
        {"batch_id": b.id, "quantity": b.quantity, "expiry_date": b.expiry_date.strftime("%Y-%m-%d")}
        for b in active_batches
    ]

    return {
        "item_id": item.id,
        "name": item.name,
        "unit": item.unit,
        "current_stock": round(current_stock, 2),
        "min_threshold": item.min_threshold if hasattr(item, 'min_threshold') and item.min_threshold is not None else 10.0,
        "consumption": consumption_list,
        "batches": batch_list
    }

def update_min_threshold(db: Session, item_id: str, new_threshold: float):
    item = db.query(Item).filter(Item.id == item_id).first()
    if not item:
        raise ValueError(f"Item '{item_id}' not found.")
    item.min_threshold = new_threshold
    db.commit()
    db.refresh(item)
    return item

def create_new_item(db: Session, item_id: str, name: str, unit: str, category: str, min_threshold: float = 10.0):
    existing = db.query(Item).filter(Item.id == item_id).first()
    if existing:
        raise ValueError(f"Item with ID '{item_id}' already exists.")
    item = Item(
        id=item_id,
        name=name,
        unit=unit,
        category=category,
        min_threshold=min_threshold
    )
    db.add(item)
    db.commit()
    db.refresh(item)
    return item

def register_expected_order(db: Session, item_id: str, vendor_id: str, quantity: float, expected_delivery: str):
    exp_date = datetime.datetime.strptime(expected_delivery, "%Y-%m-%d").date() if expected_delivery else datetime.date.today()
    order = Order(
        item_id=item_id,
        vendor_id=vendor_id,
        requested_qty=quantity,
        final_qty=quantity,
        status="confirmed",
        expected_delivery_date=exp_date,
        timeline=[
            {"event": "confirmed", "note": "Order automatically confirmed and expected", "timestamp": datetime.datetime.utcnow().isoformat()}
        ]
    )
    db.add(order)
    db.commit()
    db.refresh(order)
    return order
