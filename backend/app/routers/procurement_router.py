import datetime
import uuid
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from ..database import get_db
from ..models import Item, Vendor, Order
from ..schemas import ProcurementTriggerRequest, DiscordWebhookPayload, OrderSchema
from ..services.inventory_service import get_inventory_history
from ..services.forecasting_service import generate_forecast
from ..services.logistics_service import score_vendor_options
from ..services.procurement_service import (
    procurement_graph, STATE_STORE, parse_vendor_reply,
    evaluate_partial_offer, find_alternate_vendor, finalize_order, escalate_to_employee,
    draft_order_message, send_to_vendor
)

router = APIRouter(prefix="", tags=["Procurement Agent (PVA) & LangGraph Orchestrator"])

def execute_procurement_trigger(item_id: str, db: Session) -> dict:
    item = db.query(Item).filter(Item.id == item_id).first()
    if not item:
        raise ValueError(f"Item '{item_id}' not found.")

    # Step 1: Call IMA history
    inv_data = get_inventory_history(db, item_id)

    min_thresh = item.min_threshold if hasattr(item, 'min_threshold') and item.min_threshold is not None else 10.0

    # Step 2: Call DFA forecast
    forecast = generate_forecast(
        item_id=item_id,
        consumption_history=inv_data["consumption"],
        current_stock=inv_data["current_stock"],
        batches=inv_data["batches"],
        days_until_next_cycle=2,
        min_threshold=min_thresh
    )

    reorder_qty = forecast["reorder_qty"]
    if reorder_qty <= 0:
        # If current stock is below min threshold, set a default order of 15.0 units
        if inv_data["current_stock"] <= min_thresh:
            reorder_qty = 15.0
        else:
            # Force order quantity if user manually triggered auto-reorder
            reorder_qty = max(12.0, min_thresh * 1.5)

    # Step 3: Call CELA logistics score
    vendors = db.query(Vendor).all()
    candidate_list = [
        {
            "id": v.id,
            "name": v.name,
            "distance_km": v.distance_km,
            "vehicle_type": v.vehicle_type,
            "emission_factor": v.emission_factor,
            "avg_speed_kmh": v.avg_speed_kmh,
            "discord_channel_id": v.discord_channel_id
        }
        for v in vendors
    ]

    if not candidate_list:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="No vendors available in database.")

    logistics_res = score_vendor_options(item_id, reorder_qty, candidate_list)
    rec_v = logistics_res["recommended_vendor"]
    rec_v_db = db.query(Vendor).filter(Vendor.id == rec_v["vendor_id"]).first()
    discord_channel = rec_v_db.discord_channel_id if rec_v_db else "vendor-channel-01"
    discord_channel_name = rec_v_db.discord_channel_name if rec_v_db else "#vendor-channel"

    order_id = str(uuid.uuid4())
    thread_id = order_id

    # Create initial state for LangGraph
    initial_state = {
        "order_id": order_id,
        "thread_id": thread_id,
        "item_id": item_id,
        "item_name": item.name,
        "vendor_id": rec_v["vendor_id"],
        "vendor_name": rec_v["name"],
        "discord_channel_id": discord_channel,
        "requested_qty": reorder_qty,
        "recommended_vendor": rec_v,
        "candidate_vendor_ids": [v["id"] for v in candidate_list],
        "message_draft": None,
        "vendor_reply": None,
        "parsed_reply": None,
        "negotiation_round": 0,
        "final_qty": None,
        "status": "pending",
        "timeline": []
    }

    # Run LangGraph up to send_to_vendor
    config = {"configurable": {"thread_id": thread_id}}
    res_state = procurement_graph.invoke(initial_state, config=config)

    # Save to DB orders table
    db_order = Order(
        id=order_id,
        item_id=item_id,
        vendor_id=rec_v["vendor_id"],
        requested_qty=reorder_qty,
        final_qty=None,
        status="pending",
        negotiation_round=0,
        expected_delivery_date=datetime.date.today() + datetime.timedelta(days=1),
        emissions_kg=logistics_res["emissions_kg"],
        timeline=res_state.get("timeline", [])
    )
    db.add(db_order)
    db.commit()

    STATE_STORE[order_id] = res_state

    return {
        "order_id": order_id,
        "thread_id": thread_id,
        "status": "pending",
        "vendor_name": rec_v["name"],
        "discord_channel": discord_channel_name,
        "message_draft": res_state.get("message_draft"),
        "timeline": res_state.get("timeline")
    }

@router.post("/procurement/trigger")
def trigger_procurement(payload: ProcurementTriggerRequest, db: Session = Depends(get_db)):
    try:
        return execute_procurement_trigger(payload.item_id, db)
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail=str(e))

@router.post("/webhook/discord")
def discord_webhook_reply(payload: DiscordWebhookPayload, db: Session = Depends(get_db)):
    # 1. Match vendor by channel_id first
    matching_vendor = db.query(Vendor).filter(Vendor.discord_channel_id == payload.channel_id).first()
    db_order = None

    if matching_vendor:
        db_order = (
            db.query(Order)
            .filter(Order.vendor_id == matching_vendor.id, Order.status == "pending")
            .order_by(Order.created_at.desc())
            .first()
        )

    # 2. Fall back to any pending order or latest order
    if not db_order:
        db_order = (
            db.query(Order)
            .filter(Order.status == "pending")
            .order_by(Order.created_at.desc())
            .first()
        )

    if not db_order:
        db_order = db.query(Order).order_by(Order.created_at.desc()).first()

    if not db_order:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="No active orders found to accept reply.")

    order_id = db_order.id
    current_state = STATE_STORE.get(order_id)

    if not current_state:
        item_obj = db.query(Item).filter(Item.id == db_order.item_id).first()
        vendor_obj = db.query(Vendor).filter(Vendor.id == db_order.vendor_id).first()
        current_state = {
            "order_id": db_order.id,
            "thread_id": db_order.id,
            "item_id": db_order.item_id,
            "item_name": item_obj.name if item_obj else db_order.item_id,
            "vendor_id": db_order.vendor_id,
            "vendor_name": vendor_obj.name if vendor_obj else db_order.vendor_id,
            "discord_channel_id": payload.channel_id,
            "requested_qty": db_order.requested_qty,
            "recommended_vendor": {},
            "candidate_vendor_ids": ["vnd_freshfarms", "vnd_greengrocer", "vnd_bulksupply"],
            "message_draft": None,
            "vendor_reply": None,
            "parsed_reply": None,
            "negotiation_round": db_order.negotiation_round,
            "final_qty": db_order.final_qty,
            "status": db_order.status,
            "timeline": db_order.timeline or []
        }

    # Inject vendor reply into state
    current_state["vendor_reply"] = payload.content
    now_iso = datetime.datetime.utcnow().isoformat()
    current_state.setdefault("timeline", []).append({
        "event": "vendor_replied",
        "note": f"Vendor replied: '{payload.content}'",
        "timestamp": now_iso
    })

    # Execute parse -> conditional edge
    state = parse_vendor_reply(current_state)
    status_type = state["parsed_reply"]["status"]

    if status_type == "confirmed":
        state = finalize_order(state)
    elif status_type == "partial_availability":
        state = evaluate_partial_offer(state)
        if state.get("final_qty") is not None:
            state = finalize_order(state)
        elif state.get("status") == "escalated":
            state = escalate_to_employee(state)
        else:
            # renegotiate round
            state = draft_order_message(state)
            state = send_to_vendor(state)
    elif status_type == "rejected":
        state = find_alternate_vendor(state)
        if state.get("status") == "escalated":
            state = escalate_to_employee(state)
        else:
            state = draft_order_message(state)
            state = send_to_vendor(state)
    else:
        state = escalate_to_employee(state)

    # Sync back to DB
    db_order.vendor_id = state.get("vendor_id", db_order.vendor_id)
    db_order.status = state["status"]
    db_order.final_qty = state.get("final_qty")
    db_order.negotiation_round = state.get("negotiation_round", 0)
    db_order.timeline = state.get("timeline", [])
    db_order.updated_at = datetime.datetime.utcnow()

    # Recalculate emissions_kg for new vendor if re-routed
    new_v = db.query(Vendor).filter(Vendor.id == db_order.vendor_id).first()
    if new_v:
        from ..services.logistics_service import estimate_emissions
        v_dict = {"distance_km": new_v.distance_km, "emission_factor": new_v.emission_factor}
        db_order.emissions_kg = estimate_emissions(v_dict, db_order.requested_qty or 10.0)

    db.commit()

    STATE_STORE[order_id] = state

    latest_note = state["timeline"][-1]["note"] if state.get("timeline") else ""

    return {
        "order_id": order_id,
        "status": state["status"],
        "parsed_reply": state["parsed_reply"],
        "final_qty": state.get("final_qty"),
        "message_draft": state.get("message_draft"),
        "latest_note": latest_note,
        "timeline": state["timeline"]
    }


@router.get("/orders")
def get_orders(db: Session = Depends(get_db)):
    orders = db.query(Order).order_by(Order.created_at.desc()).all()
    res = []
    for o in orders:
        item = db.query(Item).filter(Item.id == o.item_id).first()
        vendor = db.query(Vendor).filter(Vendor.id == o.vendor_id).first()
        res.append({
            "order_id": o.id,
            "item_id": o.item_id,
            "item_name": item.name if item else o.item_id,
            "vendor_id": o.vendor_id,
            "vendor_name": vendor.name if vendor else o.vendor_id,
            "requested_qty": o.requested_qty,
            "final_qty": o.final_qty,
            "status": o.status,
            "negotiation_round": o.negotiation_round,
            "emissions_kg": o.emissions_kg,
            "created_at": o.created_at.isoformat(),
            "updated_at": o.updated_at.isoformat() if o.updated_at else o.created_at.isoformat(),
            "timeline": o.timeline or []
        })
    return res

@router.get("/orders/{order_id}")
def get_order_detail(order_id: str, db: Session = Depends(get_db)):
    o = db.query(Order).filter(Order.id == order_id).first()
    if not o:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Order '{order_id}' not found.")

    item = db.query(Item).filter(Item.id == o.item_id).first()
    vendor = db.query(Vendor).filter(Vendor.id == o.vendor_id).first()

    return {
        "order_id": o.id,
        "item_id": o.item_id,
        "item_name": item.name if item else o.item_id,
        "vendor_id": o.vendor_id,
        "vendor_name": vendor.name if vendor else o.vendor_id,
        "requested_qty": o.requested_qty,
        "final_qty": o.final_qty,
        "status": o.status,
        "negotiation_round": o.negotiation_round,
        "emissions_kg": o.emissions_kg,
        "created_at": o.created_at.isoformat(),
        "updated_at": o.updated_at.isoformat() if o.updated_at else o.created_at.isoformat(),
        "timeline": o.timeline or []
    }
