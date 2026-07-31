import datetime
import pandas as pd
from typing import List, Dict, Any, Optional

def compute_baseline(consumption_history: List[Dict[str, Any]]) -> Dict[str, float]:
    if not consumption_history:
        raise ValueError("Consumption history cannot be empty.")

    df = pd.DataFrame(consumption_history)
    if "date" in df.columns:
        df["date"] = pd.to_datetime(df["date"])
        df = df.sort_values("date")

    used_series = df["used"] if "used" in df.columns else pd.Series([0.0])

    avg_7day = float(used_series.tail(7).mean()) if len(used_series) > 0 else 0.0
    avg_30day = float(used_series.tail(30).mean()) if len(used_series) > 0 else 0.0

    baseline_avg_daily = (0.6 * avg_7day) + (0.4 * avg_30day)
    # Default minimum base daily usage to 5.0 units if no history exists yet
    if baseline_avg_daily < 1.0:
        baseline_avg_daily = 5.0

    return {
        "avg_7day": round(avg_7day, 2),
        "avg_30day": round(avg_30day, 2),
        "baseline_avg_daily": round(baseline_avg_daily, 2)
    }

def compute_reorder_qty(
    baseline_avg_daily: float,
    current_stock: float,
    batches: List[Dict[str, Any]],
    days_until_next_cycle: int = 2,
    min_threshold: float = 10.0
) -> Dict[str, Any]:
    safe_stock = max(0.0, current_stock)
    days_cycle = max(1, days_until_next_cycle)

    safety_buffer = baseline_avg_daily * 0.5
    buffer_adjusted = False
    nearest_expiry_date_str = None
    days_until_nearest_expiry = None

    if batches:
        today = datetime.date.today()
        expiry_days_list = []
        for b in batches:
            exp_str = b.get("expiry_date")
            if exp_str:
                try:
                    exp_d = datetime.datetime.strptime(exp_str, "%Y-%m-%d").date()
                    diff = (exp_d - today).days
                    expiry_days_list.append((diff, exp_str))
                except Exception:
                    pass

        if expiry_days_list:
            expiry_days_list.sort(key=lambda x: x[0])
            days_until_nearest_expiry, nearest_expiry_date_str = expiry_days_list[0]

            if days_until_nearest_expiry <= days_cycle:
                safety_buffer = 0.0
                buffer_adjusted = True

    target_stock = max(baseline_avg_daily * days_cycle, min_threshold * 1.5 if min_threshold else 15.0)
    reorder_point = baseline_avg_daily * days_cycle
    reorder_qty_raw = target_stock - safe_stock + safety_buffer
    # Ensure a sensible minimum reorder quantity (e.g. 10.0) if reorder is triggered or requested
    reorder_qty = max(0.0, reorder_qty_raw)
    if safe_stock < min_threshold and reorder_qty < 10.0:
        reorder_qty = max(10.0, min_threshold * 1.5 - safe_stock)

    return {
        "reorder_point": round(reorder_point, 2),
        "reorder_qty": round(reorder_qty, 2),
        "safety_buffer": round(safety_buffer, 2),
        "nearest_expiry_date": nearest_expiry_date_str,
        "days_until_nearest_expiry": days_until_nearest_expiry,
        "buffer_adjusted_for_expiry": buffer_adjusted
    }

def generate_forecast(
    item_id: str,
    consumption_history: List[Dict[str, Any]],
    current_stock: float,
    batches: List[Dict[str, Any]],
    days_until_next_cycle: int = 2,
    min_threshold: float = 10.0
) -> Dict[str, Any]:
    baseline_info = compute_baseline(consumption_history)
    baseline_avg = baseline_info["baseline_avg_daily"]

    reorder_info = compute_reorder_qty(
        baseline_avg_daily=baseline_avg,
        current_stock=current_stock,
        batches=batches,
        days_until_next_cycle=days_until_next_cycle,
        min_threshold=min_threshold
    )

    # Try AI-based Reasoning using Groq
    import os
    from app.ai_utils import call_groq_ai
    
    ai_reasoning = "Standard mathematical forecast applied."
    ai_adjusted_qty = reorder_info["reorder_qty"]
    
    if os.getenv("GROQ_API_KEY") or os.getenv("GEMINI_API_KEY") or os.getenv("OPENAI_API_KEY"):
        try:
            calc_qty = reorder_info["reorder_qty"]
            prompt = (
                f"You are an AI Demand Forecasting Agent (DFA) for a sustainable restaurant.\n"
                f"Review this calculated reorder quantity and adjust slightly if needed for safety stock or upcoming demand.\n"
                f"- Current Stock: {current_stock}\n"
                f"- Baseline Avg Daily Usage: {baseline_avg}\n"
                f"- Mathematically Calculated Reorder Qty: {calc_qty}\n"
                f"- Days until nearest expiry: {reorder_info['days_until_nearest_expiry']}\n\n"
                f"CRITICAL CONSTRAINT: Do NOT suggest extreme or bulk quantities (like 100+ or 500+). The adjusted quantity MUST stay reasonable and close to {calc_qty} (between {round(max(5.0, calc_qty * 0.8), 1)} and {round(max(15.0, calc_qty * 1.5), 1)}).\n"
                f"Return JSON strictly formatted with: {{\"adjusted_reorder_qty\": float, \"reasoning\": \"string\"}}"
            )
            
            parsed_json = call_groq_ai(
                prompt=prompt,
                system_prompt="You are an AI Demand Forecasting Agent.",
                response_format="json_object"
            )
            
            if parsed_json and "adjusted_reorder_qty" in parsed_json:
                raw_adj = float(parsed_json["adjusted_reorder_qty"])
                # Safety Clamp: Prevent LLM hallucination from exceeding 2x calculated or 50kg max for standard restaurant items
                max_allowed = max(calc_qty * 2.0, 35.0)
                ai_adjusted_qty = round(max(5.0, min(raw_adj, max_allowed)), 1)
                ai_reasoning = "AI Agent: " + parsed_json.get("reasoning", "")
        except Exception as e:
            print(f"[Forecast AI Error] {e}")

    return {
        "item_id": item_id,
        "baseline_avg_daily": baseline_avg,
        "reorder_point": reorder_info["reorder_point"],
        "reorder_qty": ai_adjusted_qty,
        "ai_reasoning": ai_reasoning,
        "reasoning_data": {
            "avg_7day": baseline_info["avg_7day"],
            "avg_30day": baseline_info["avg_30day"],
            "days_until_next_cycle": days_until_next_cycle,
            "safety_buffer": reorder_info["safety_buffer"],
            "nearest_expiry_date": reorder_info["nearest_expiry_date"],
            "days_until_nearest_expiry": reorder_info["days_until_nearest_expiry"],
            "buffer_adjusted_for_expiry": reorder_info["buffer_adjusted_for_expiry"]
        }
    }
