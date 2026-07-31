import os
import json
import httpx
from typing import Dict, Any, Optional

def call_groq_ai(
    prompt: str, 
    system_prompt: str = "You are a helpful AI agent.", 
    model: str = "llama-3.3-70b-versatile", 
    response_format: str = "json_object"
) -> Optional[Dict[str, Any]]:
    """
    Calls the Groq API using the OpenAI-compatible endpoint.
    Returns the parsed JSON dictionary if response_format is "json_object".
    """
    api_key = os.getenv("GROQ_API_KEY")
    if not api_key:
        return None
        
    url = "https://api.groq.com/openai/v1/chat/completions"
    headers = {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json"
    }
    
    payload = {
        "model": model,
        "messages": [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": prompt}
        ]
    }
    
    if response_format == "json_object":
        payload["response_format"] = {"type": "json_object"}
        
    try:
        with httpx.Client(timeout=httpx.Timeout(3.0, connect=0.3)) as client:
            resp = client.post(url, json=payload, headers=headers)
            if resp.status_code == 200:
                res_data = resp.json()
                content = res_data["choices"][0]["message"]["content"]
                if response_format == "json_object":
                    return json.loads(content)
                return {"text": content}
            else:
                return None
    except Exception:
        return None

def generate_food_rescue_ai_suggestion(item_name: str, quantity: float, unit: str, days_until_expiry: int) -> Dict[str, Any]:
    """
    Generates dynamic food rescue suggestions (daily specials, discount %, recipe ideas, donation partner).
    Falls back to deterministic rule-based output if Groq API key is not present.
    """
    system_prompt = (
        "You are the Food Rescue Agent (FRA) for GRACE. Your job is to prevent food waste "
        "by recommending high-margin daily specials or food bank donations for ingredients near expiry."
    )
    prompt = (
        f"Item: {item_name}, Quantity: {quantity} {unit}, Days until expiry: {days_until_expiry}.\n"
        "Return a JSON object with fields:\n"
        "- recommended_action: 'special' or 'donation'\n"
        "- special_dish_name: creative dish name incorporating this item\n"
        "- discount_percent: suggested menu discount % (10 to 40)\n"
        "- recipe_notes: brief 1-sentence culinary tip\n"
        "- donation_partner: recommended local charity/food bank (e.g. 'City Harvest', 'Second Harvest')\n"
        "- reasoning: brief explanation"
    )
    
    api_key = os.getenv("GROQ_API_KEY")
    if api_key and api_key.strip() and not api_key.startswith("your_"):
        ai_res = call_groq_ai(prompt, system_prompt=system_prompt)
        if ai_res and isinstance(ai_res, dict) and "recommended_action" in ai_res:
            return ai_res
        
    # Rule-based fallback
    action = "special" if days_until_expiry >= 2 or quantity < 25 else "donation"
    dish_name = f"Chef's Special: Roasted {item_name.title()} & Herb Infusion"
    discount = 25.0 if days_until_expiry <= 2 else 15.0
    recipe = f"Flash-sear or incorporate into evening soup/sauce prep to maximize flavor and usage."
    partner = "City Harvest Food Rescue" if action == "donation" else "Second Harvest"
    
    return {
        "recommended_action": action,
        "special_dish_name": dish_name,
        "discount_percent": discount,
        "recipe_notes": recipe,
        "donation_partner": partner,
        "reasoning": f"Item has {days_until_expiry} days remaining. Action '{action}' minimizes landfill waste and recovers value."
    }

def parse_vendor_discord_message_with_groq(reply_text: str, requested_qty: float, item_name: str = "Items", vendor_name: str = "Vendor") -> Optional[Dict[str, Any]]:
    """
    Extracts intent, available quantity, reasoning, and recommended reply from raw Discord vendor messages using Groq LLM (llama-3.3-70b-versatile).
    """
    system_prompt = (
        "You are GRACE's AI Procurement Negotiation & NLP Agent. "
        "Your task is to analyze raw messages sent by food suppliers/vendors over Discord in response to purchase orders, "
        "extract their true intent, quantify any available inventory, and output structured JSON."
    )
    prompt = (
        f"Order Request Details:\n"
        f"- Item: {item_name}\n"
        f"- Requested Quantity: {requested_qty}\n"
        f"- Vendor: {vendor_name}\n"
        f"- Vendor's Raw Discord Reply: \"{reply_text}\"\n\n"
        f"Analyze the message and classify into one of these status categories:\n"
        f"1. \"confirmed\": Vendor accepts or agrees to fulfill full/requested order (e.g., 'ok', 'sure', 'yes', 'we can send 25', 'confirmed').\n"
        f"2. \"partial_availability\": Vendor offers partial quantity or has a shortage (e.g., 'can only do 15kg', 'max 10 units', 'we have 18 available').\n"
        f"3. \"rejected\": Vendor declines or is out of stock (e.g., 'out of stock', 'no tomatoes left', 'cannot deliver').\n"
        f"4. \"unclear\": Message is vague, ambiguous, or requires human employee intervention.\n\n"
        f"Return JSON strictly formatted with:\n"
        f"{{\n"
        f"  \"status\": \"confirmed\" | \"partial_availability\" | \"rejected\" | \"unclear\",\n"
        f"  \"available_qty\": float or null,\n"
        f"  \"reasoning\": \"Short explanation of vendor intent\",\n"
        f"  \"discord_reply\": \"Polite confirmation or response text to send back in Discord\"\n"
        f"}}"
    )
    return call_groq_ai(prompt=prompt, system_prompt=system_prompt, model="llama-3.3-70b-versatile", response_format="json_object")


