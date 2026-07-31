from typing import List, Dict, Any

def estimate_emissions(vendor: Dict[str, Any], load_weight_kg: float) -> float:
    dist = vendor.get("distance_km", 10.0)
    ef = vendor.get("emission_factor", 0.15)
    return round(dist * load_weight_kg * ef, 2)

def estimate_delivery_time(vendor: Dict[str, Any]) -> float:
    dist = vendor.get("distance_km", 10.0)
    speed = vendor.get("avg_speed_kmh", 35.0) or 35.0
    return round((dist / speed) + 0.5, 2)

def score_vendor_options(item_id: str, quantity: float, candidate_vendors: List[Dict[str, Any]]) -> Dict[str, Any]:
    if not candidate_vendors:
        raise ValueError("Candidate vendors list cannot be empty.")

    if quantity <= 0:
        raise ValueError("Quantity must be greater than zero for logistics scoring.")

    scored_options = []
    for v in candidate_vendors:
        emissions = estimate_emissions(v, quantity)
        deliv_time = estimate_delivery_time(v)
        scored_options.append({
            "vendor_id": v["id"] if "id" in v else v.get("vendor_id"),
            "name": v.get("name", "Unknown Vendor"),
            "distance_km": v.get("distance_km", 10.0),
            "vehicle_type": v.get("vehicle_type", "van"),
            "emission_factor": v.get("emission_factor", 0.15),
            "emissions_kg": emissions,
            "delivery_time_hours": deliv_time,
            "raw_vendor": v
        })

    max_em = max(s["emissions_kg"] for s in scored_options) or 1.0
    max_dt = max(s["delivery_time_hours"] for s in scored_options) or 1.0

    for s in scored_options:
        norm_em = 1.0 - (s["emissions_kg"] / max_em) if max_em > 0 else 1.0
        norm_dt = 1.0 - (s["delivery_time_hours"] / max_dt) if max_dt > 0 else 1.0
        s["score"] = round((0.65 * norm_em) + (0.35 * norm_dt), 2)

    # Sort descending by score
    scored_options.sort(key=lambda x: x["score"], reverse=True)

    best_vendor_data = scored_options[0]

    ranked_list = [
        {
            "vendor_id": s["vendor_id"],
            "name": s["name"],
            "emissions_kg": s["emissions_kg"],
            "delivery_time_hours": s["delivery_time_hours"],
            "score": s["score"]
        }
        for s in scored_options
    ]

    recommended_vendor = {
        "vendor_id": best_vendor_data["vendor_id"],
        "name": best_vendor_data["name"],
        "distance_km": best_vendor_data["distance_km"],
        "vehicle_type": best_vendor_data["vehicle_type"],
        "emission_factor": best_vendor_data["emission_factor"]
    }

    # Try AI-based Reasoning using Groq
    import os
    from app.ai_utils import call_groq_ai
    
    ai_reasoning = f"Vendor {best_vendor_data['name']} was selected for optimal balance of speed and emissions."
    if os.getenv("GROQ_API_KEY") or os.getenv("GEMINI_API_KEY") or os.getenv("OPENAI_API_KEY"):
        try:
            prompt = (
                f"You are an AI Logistics Agent. You need to explain why a specific vendor was chosen.\n"
                f"Item requested: {quantity} units.\n"
                f"Selected Vendor: {best_vendor_data['name']} (Emissions: {best_vendor_data['emissions_kg']}kg, Delivery: {best_vendor_data['delivery_time_hours']} hrs, Score: {best_vendor_data['score']})\n"
                f"Other options: {[v['name'] for v in scored_options[1:3]]}\n"
                f"Provide a 1-2 sentence explanation of why the selected vendor is the best choice.\n"
                f"Return JSON strictly formatted with: {{\"reasoning\": \"string\"}}"
            )
            
            parsed_json = call_groq_ai(
                prompt=prompt,
                system_prompt="You are an AI Logistics Agent.",
                response_format="json_object"
            )
            
            if parsed_json and "reasoning" in parsed_json:
                ai_reasoning = "AI Agent: " + parsed_json["reasoning"]
        except Exception as e:
            print(f"[Logistics AI Error] {e}")

    recommended_vendor["ai_reasoning"] = ai_reasoning

    return {
        "recommended_vendor": recommended_vendor,
        "emissions_kg": best_vendor_data["emissions_kg"],
        "delivery_time_hours": best_vendor_data["delivery_time_hours"],
        "ranked_options": ranked_list
    }
