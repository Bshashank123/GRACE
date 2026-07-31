import datetime
import os
from typing import List, Dict, Any
from sqlalchemy.orm import Session
from ..models import Item, Batch, ConsumptionLog, RescueAction, Employee
from ..ai_utils import generate_food_rescue_ai_suggestion
from .inventory_service import log_stock_event

FOOD_RESCUE_DISCORD_CHANNEL = os.getenv("FOOD_RESCUE_DISCORD_CHANNEL", "")

def scan_expiring_inventory(db: Session) -> Dict[str, Any]:
    """
    Scans active inventory batches expiring within 3 days.
    Calculates surplus risk and generates food rescue recommendations ('special' vs 'donation').
    """
    today = datetime.date.today()
    cutoff_date = today + datetime.timedelta(days=3)

    expiring_batches = (
        db.query(Batch)
        .filter(Batch.status == "active", Batch.quantity > 0, Batch.expiry_date <= cutoff_date)
        .order_by(Batch.expiry_date.asc())
        .all()
    )

    recommendations = []
    for batch in expiring_batches:
        item = db.query(Item).filter(Item.id == batch.item_id).first()
        if not item:
            continue

        days_until_exp = (batch.expiry_date - today).days
        if days_until_exp < 0:
            days_until_exp = 0

        # Run quick AI/rule-based suggestion generator
        ai_suggestion = generate_food_rescue_ai_suggestion(
            item_name=item.name,
            quantity=batch.quantity,
            unit=item.unit,
            days_until_expiry=days_until_exp
        )

        at_risk_qty = round(batch.quantity, 2)
        co2e_prevented = round(at_risk_qty * 2.5, 2)  # 2.5 kg CO2e methane prevented per kg food saved
        financial_value = round(at_risk_qty * 8.50, 2)  # $8.50/kg estimated value

        recommendations.append({
            "batch_id": batch.id,
            "item_id": item.id,
            "item_name": item.name,
            "quantity": batch.quantity,
            "unit": item.unit,
            "expiry_date": batch.expiry_date.strftime("%Y-%m-%d"),
            "days_until_expiry": days_until_exp,
            "at_risk_qty": at_risk_qty,
            "recommended_action": ai_suggestion.get("recommended_action", "special"),
            "special_dish_name": ai_suggestion.get("special_dish_name"),
            "discount_percent": ai_suggestion.get("discount_percent", 20.0),
            "recipe_notes": ai_suggestion.get("recipe_notes"),
            "donation_partner": ai_suggestion.get("donation_partner", "City Harvest Food Rescue"),
            "estimated_co2e_prevented": co2e_prevented,
            "estimated_financial_value": financial_value
        })

    return {
        "total_expiring_batches": len(recommendations),
        "expiring_items": recommendations
    }

def execute_rescue_action(db: Session, action_data: Dict[str, Any]) -> Dict[str, Any]:
    """
    Executes a food rescue action (Put on Special or Food Bank Donation).
    Deducts stock via FEFO, records RescueAction audit log, and notifies Discord.
    """
    item_id = action_data["item_id"]
    quantity = float(action_data["quantity"])
    action_type = action_data["action_type"]
    batch_id = action_data.get("batch_id")
    special_dish_name = action_data.get("special_dish_name")
    discount_percent = action_data.get("discount_percent")
    donation_partner = action_data.get("donation_partner")
    notes = action_data.get("notes")
    post_to_discord = action_data.get("post_to_discord", False)

    item = db.query(Item).filter(Item.id == item_id).first()
    if not item:
        raise ValueError(f"Item with ID '{item_id}' not found.")

    co2e_prevented = round(quantity * 2.5, 2)
    financial_value = round(quantity * 8.50, 2)

    rescue_record = RescueAction(
        item_id=item_id,
        batch_id=batch_id,
        action_type=action_type,
        quantity=quantity,
        special_dish_name=special_dish_name,
        discount_percent=discount_percent,
        donation_partner=donation_partner,
        co2e_prevented_kg=co2e_prevented,
        financial_value_saved=financial_value,
        status="completed",
        notes=notes or f"Rescued via FRA agent action '{action_type}'"
    )
    db.add(rescue_record)

    # Log consumption event as 'used' to deduct inventory stock via FEFO
    try:
        emp = db.query(Employee).first()
        emp_id = emp.id if emp else "emp_01"
        log_stock_event(
            db=db,
            item_id=item_id,
            employee_id=emp_id,
            action_type="used",
            quantity=quantity,
            note=f"[FRA Food Rescue] Action: {action_type} ({special_dish_name or donation_partner or 'Kitchen Prep'})"
        )
    except Exception as e:
        print(f"[FRA Service] Inventory deduction note: {e}")

    db.commit()
    db.refresh(rescue_record)

    # Optional Discord notification
    if post_to_discord:
        try:
            from .procurement_service import send_discord_channel_message
            if action_type == "special":
                discord_msg = (
                    f"🌿 **FOOD RESCUE SPECIAL ANNOUNCEMENT** 🍽️\n"
                    f"**Dish:** {special_dish_name or 'Chef Special'}\n"
                    f"**Featured Ingredient:** {quantity}{item.unit} of fresh {item.name}\n"
                    f"**Discount:** {discount_percent or 20}% OFF Tonight Only!\n"
                    f"**Environmental Impact:** Saved {co2e_prevented}kg of CO2e methane emissions from landfill! 💚"
                )
            else:
                discord_msg = (
                    f"📦 **FOOD BANK DONATION DISPATCHED** 🤝\n"
                    f"**Partner:** {donation_partner or 'City Harvest'}\n"
                    f"**Donated Supply:** {quantity}{item.unit} of surplus {item.name}\n"
                    f"**Meals Provided:** ~{round(quantity * 2.0)} nutritious meals\n"
                    f"**Impact:** Diverted from landfill ({co2e_prevented}kg CO2e prevented)."
                )
            send_discord_channel_message(FOOD_RESCUE_DISCORD_CHANNEL, discord_msg)
        except Exception as err:
            print(f"[FRA Service] Discord notification check: {err}")

    return {
        "action_id": rescue_record.id,
        "item_id": item.id,
        "item_name": item.name,
        "batch_id": rescue_record.batch_id,
        "action_type": rescue_record.action_type,
        "quantity": rescue_record.quantity,
        "unit": item.unit,
        "special_dish_name": rescue_record.special_dish_name,
        "discount_percent": rescue_record.discount_percent,
        "donation_partner": rescue_record.donation_partner,
        "co2e_prevented_kg": rescue_record.co2e_prevented_kg,
        "financial_value_saved": rescue_record.financial_value_saved,
        "status": rescue_record.status,
        "created_at": rescue_record.created_at.isoformat()
    }

def get_rescue_stats(db: Session) -> Dict[str, Any]:
    """
    Computes overall food rescue statistics.
    """
    actions = db.query(RescueAction).all()
    total_qty = sum(a.quantity for a in actions)
    total_co2e = sum(a.co2e_prevented_kg for a in actions)
    total_dollars = sum(a.financial_value_saved for a in actions)
    total_meals = round(total_qty * 2.0, 1)

    return {
        "total_rescued_kg": round(total_qty, 2),
        "total_meals_saved": total_meals,
        "total_co2e_prevented_kg": round(total_co2e, 2),
        "total_dollars_saved": round(total_dollars, 2),
        "actions_count": len(actions)
    }

def get_historical_rescue_actions(db: Session) -> List[Dict[str, Any]]:
    """
    Returns list of all historical rescue actions.
    """
    actions = db.query(RescueAction).order_by(RescueAction.created_at.desc()).all()
    res = []
    for a in actions:
        item = db.query(Item).filter(Item.id == a.item_id).first()
        item_name = item.name if item else "Unknown Item"
        unit = item.unit if item else "kg"

        res.append({
            "action_id": a.id,
            "item_id": a.item_id,
            "item_name": item_name,
            "batch_id": a.batch_id,
            "action_type": a.action_type,
            "quantity": a.quantity,
            "unit": unit,
            "special_dish_name": a.special_dish_name,
            "discount_percent": a.discount_percent,
            "donation_partner": a.donation_partner,
            "co2e_prevented_kg": a.co2e_prevented_kg,
            "financial_value_saved": a.financial_value_saved,
            "status": a.status,
            "created_at": a.created_at.isoformat()
        })
    return res
