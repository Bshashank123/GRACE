import datetime
import uuid
from typing import TypedDict, Optional, List, Literal, Dict, Any

from langgraph.graph import StateGraph, END
from langgraph.checkpoint.memory import MemorySaver

# 1. State Definition
class TimelineEvent(TypedDict):
    event: str  # drafted | sent | vendor_replied | renegotiating | confirmed | escalated | rejected | alternate_vendor_found
    note: Optional[str]
    timestamp: str

class ProcurementState(TypedDict):
    order_id: str
    thread_id: str
    item_id: str
    item_name: str
    vendor_id: str
    vendor_name: str
    discord_channel_id: str
    requested_qty: float
    recommended_vendor: Dict[str, Any]
    candidate_vendor_ids: List[str]
    message_draft: Optional[str]
    vendor_reply: Optional[str]
    parsed_reply: Optional[Dict[str, Any]]
    negotiation_round: int
    final_qty: Optional[float]
    status: Literal["pending", "confirmed", "escalated", "rejected"]
    timeline: List[TimelineEvent]

# Helper to append timeline event
def add_timeline(state: ProcurementState, event: str, note: Optional[str] = None):
    now_iso = datetime.datetime.utcnow().isoformat()
    timeline = list(state.get("timeline", []))
    timeline.append({
        "event": event,
        "note": note,
        "timestamp": now_iso
    })
    state["timeline"] = timeline
    return state

# 2. Node Implementation Functions
def draft_order_message(state: ProcurementState) -> ProcurementState:
    item_name = state["item_name"]
    qty = state["requested_qty"]
    vendor_name = state["vendor_name"]
    round_num = state.get("negotiation_round", 0)

    import os
    from app.ai_utils import call_groq_ai

    draft = ""
    event_type = "drafted"
    note = f"Drafted initial order for {qty} {item_name}"
    
    if os.getenv("GROQ_API_KEY") or os.getenv("GEMINI_API_KEY") or os.getenv("OPENAI_API_KEY"):
        prompt_type = "initial purchase order" if round_num == 0 else f"renegotiation (round {round_num})"
        sys_prompt = "You are GRACE, an AI procurement agent for a restaurant. Write a concise, professional, friendly Discord message to a vendor."
        user_prompt = (
            f"Vendor: {vendor_name}\n"
            f"Item: {qty} units of {item_name}\n"
            f"Message type: {prompt_type}\n"
            "Format: Just the message text. Include a polite greeting. Ask them to confirm availability. Keep it under 3 sentences.\n"
            "Return JSON: {\"message\": \"your message string\"}"
        )
        try:
            parsed = call_groq_ai(prompt=user_prompt, system_prompt=sys_prompt, response_format="json_object")
            if parsed and "message" in parsed:
                draft = parsed["message"]
                note = f"AI drafted personalized {prompt_type} message"
                event_type = "drafted" if round_num == 0 else "renegotiating"
        except Exception as e:
            print(f"[Draft AI Error] {e}")

    # Fallback if AI fails or no key
    if not draft:
        if round_num == 0:
            draft = (
                f"**GRACE PURCHASE ORDER #{state['order_id'][:8]}**\n"
                f"Hello {vendor_name},\n"
                f"We would like to place an order for **{qty} {item_name}**.\n"
                f"Requested Delivery: Tomorrow morning.\n"
                f"Please reply to confirm availability."
            )
            event_type = "drafted"
            note = f"Drafted initial order for {qty} {item_name}"
        else:
            draft = (
                f"**GRACE ORDER REVISION (Round {round_num})**\n"
                f"Hi {vendor_name},\n"
                f"Thank you for the update. Could we adjust the order for **{item_name}** to **{qty}** instead?\n"
                f"Please confirm if this quantity works."
            )
            event_type = "renegotiating"
            note = f"Drafted renegotiation message (Round {round_num}) for {qty} {item_name}"

    state["message_draft"] = draft
    add_timeline(state, event_type, note)
    return state

import os
import httpx

def send_discord_channel_message(channel_id: str, content: str):
    token = os.getenv("DISCORD_BOT_TOKEN")
    safe_content = (content or "").encode("ascii", "ignore").decode("ascii")
    if not token or token == "YOUR_DISCORD_BOT_TOKEN_HERE":
        print(f"[Stub Discord] Would send to channel {channel_id}: {safe_content[:50]}...")
        return False

    url = f"https://discord.com/api/v10/channels/{channel_id}/messages"
    headers = {
        "Authorization": f"Bot {token}",
        "Content-Type": "application/json"
    }
    payload = {"content": content}

    try:
        with httpx.Client() as client:
            resp = client.post(url, json=payload, headers=headers, timeout=5.0)
            if resp.status_code in [200, 201]:
                print(f"[Discord API] Successfully posted order to channel {channel_id}")
                return True
            else:
                print(f"[Discord API Error] {resp.status_code}: {resp.text}")
                return False
    except Exception as e:
        print(f"[Discord API Exception] {e}")
        return False

def send_to_vendor(state: ProcurementState) -> ProcurementState:
    state["status"] = "pending"
    channel_id = state.get("discord_channel_id", "")
    message_text = state.get("message_draft", "")

    # Post message directly to Discord channel if token is set
    posted = False
    if channel_id and message_text:
        posted = send_discord_channel_message(channel_id, message_text)

    vendor_name = state.get("vendor_name", "Vendor")
    note = f"Order sent to {vendor_name} via Discord" if posted else f"Order queued for {vendor_name} Discord channel"
    add_timeline(state, "sent", note)
    return state

def parse_vendor_reply(state: ProcurementState) -> ProcurementState:
    reply_text = (state.get("vendor_reply") or "").strip()
    reply_clean = reply_text.lower().strip(" .!?,;")
    req_qty = state["requested_qty"]
    item_name = state.get("item_name", "Items")
    vendor_name = state.get("vendor_name", "Vendor")

    # 1. Try AI-based Reasoning using Groq LLM (llama-3.3-70b-versatile)
    from app.ai_utils import parse_vendor_discord_message_with_groq
    parsed = None

    try:
        groq_res = parse_vendor_discord_message_with_groq(
            reply_text=reply_text,
            requested_qty=req_qty,
            item_name=item_name,
            vendor_name=vendor_name
        )
        if groq_res and isinstance(groq_res, dict) and "status" in groq_res:
            raw_status = str(groq_res.get("status", "confirmed")).lower()
            raw_qty = groq_res.get("available_qty")
            try:
                avail = float(raw_qty) if raw_qty is not None else req_qty
            except (ValueError, TypeError):
                avail = req_qty

            parsed = {
                "status": raw_status if raw_status in ["confirmed", "partial_availability", "rejected", "unclear"] else "confirmed",
                "available_qty": avail,
                "note": f"Groq AI Agent Reasoning: {groq_res.get('reasoning', reply_text)}",
                "discord_reply": groq_res.get("discord_reply")
            }
            if groq_res.get("discord_reply"):
                state["message_draft"] = groq_res.get("discord_reply")
    except Exception as e:
        print(f"[Groq AI Parsing Exception] {e}")

    # 2. Rule-based Fast NLP Fallback if Groq API key is missing or call fails
    if not parsed:
        affirmative_words = ["ok", "okay", "yes", "yep", "sure", "deal", "confirm", "confirmed", "accepted", "sounds good", "k", "fine", "will do", "received"]
        if reply_clean in affirmative_words:
            parsed = {
                "status": "confirmed",
                "available_qty": req_qty,
                "note": f"Vendor confirmed full quantity ({req_qty} units)"
            }
        else:
            import re
            reply_lower = reply_text.lower()
            numbers = re.findall(r"(\d+(?:\.\d+)?)", reply_lower)
            extracted_num = float(numbers[0]) if numbers else None

            if any(k in reply_lower for k in ["only", "partial", "shortage", "max", "instead of", "can do", "just"]):
                avail_qty = extracted_num if extracted_num is not None else req_qty * 0.7
                parsed = {"status": "partial_availability", "available_qty": avail_qty, "note": f"Vendor counter-offer: {avail_qty} units"}
            elif any(k in reply_lower for k in ["confirm", "ok", "yes", "deal", "sounds good", "accepted", "available", "will send"]):
                if extracted_num is not None and extracted_num < req_qty:
                    parsed = {"status": "partial_availability", "available_qty": extracted_num, "note": f"Vendor offers {extracted_num} units"}
                else:
                    parsed = {"status": "confirmed", "available_qty": req_qty, "note": "Vendor confirmed full quantity"}
            elif any(k in reply_lower for k in ["out of stock", "no", "reject", "sorry", "cannot", "unavailable"]):
                parsed = {"status": "rejected", "available_qty": 0.0, "note": "Vendor declined order"}
            else:
                if extracted_num is not None and extracted_num > 0:
                    parsed = {"status": "partial_availability", "available_qty": extracted_num, "note": f"Vendor counter-offer: {extracted_num} units"}
                else:
                    parsed = {"status": "unclear", "available_qty": None, "note": "Unclear response"}

    state["parsed_reply"] = parsed
    return state


def route_by_reply_status(state: ProcurementState) -> str:
    parsed = state.get("parsed_reply") or {}
    status = parsed.get("status")

    if status == "confirmed":
        return "finalize_order"
    elif status == "partial_availability":
        return "evaluate_partial_offer"
    elif status == "rejected":
        return "find_alternate_vendor"
    else:
        return "escalate_to_employee"

def evaluate_partial_offer(state: ProcurementState) -> ProcurementState:
    parsed = state.get("parsed_reply") or {}
    avail_qty = parsed.get("available_qty", 0.0)
    req_qty = state["requested_qty"]

    # Minimum threshold: accept if partial is >= 50% of requested quantity
    min_acceptable = req_qty * 0.5

    if avail_qty >= min_acceptable:
        state["final_qty"] = avail_qty
        add_timeline(state, "confirmed", f"Accepted partial quantity offer: {avail_qty}")
        return state
    else:
        current_round = state.get("negotiation_round", 0)
        if current_round < 2:
            state["negotiation_round"] = current_round + 1
            state["requested_qty"] = avail_qty  # adjust request to available
            return state
        else:
            state["status"] = "escalated"
            return state

def route_after_evaluating_partial(state: ProcurementState) -> str:
    if state.get("final_qty") is not None:
        return "finalize_order"
    elif state.get("negotiation_round", 0) <= 2 and state.get("status") != "escalated":
        return "draft_order_message"
    else:
        return "escalate_to_employee"

def find_alternate_vendor(state: ProcurementState) -> ProcurementState:
    # Exclude current vendor
    current_v = state["vendor_id"]
    candidates = state.get("candidate_vendor_ids", [])
    remaining = [v for v in candidates if v != current_v]

    if remaining:
        # Switch to first available backup vendor
        new_v_id = remaining[0]
        state["vendor_id"] = new_v_id
        state["vendor_name"] = f"Vendor {new_v_id}"
        state["discord_channel_id"] = f"channel-{new_v_id}"
        state["candidate_vendor_ids"] = remaining
        state["negotiation_round"] = 0
        add_timeline(state, "alternate_vendor_found", f"Re-routed order to alternate vendor {new_v_id}")
    else:
        state["status"] = "escalated"
        add_timeline(state, "rejected", "All candidate vendors declined order")

    return state

def route_after_alternate_search(state: ProcurementState) -> str:
    if state.get("status") == "escalated":
        return "escalate_to_employee"
    else:
        return "draft_order_message"

def escalate_to_employee(state: ProcurementState) -> ProcurementState:
    state["status"] = "escalated"
    add_timeline(state, "escalated", "Order escalated for manual employee review on dashboard")
    return state

def finalize_order(state: ProcurementState) -> ProcurementState:
    state["status"] = "confirmed"
    if state.get("final_qty") is None:
        state["final_qty"] = state["requested_qty"]
    add_timeline(state, "confirmed", f"Order confirmed for {state['final_qty']} units")
    return state

# 3. Build LangGraph Workflow
memory_checkpointer = MemorySaver()

workflow = StateGraph(ProcurementState)

# Add Nodes
workflow.add_node("draft_order_message", draft_order_message)
workflow.add_node("send_to_vendor", send_to_vendor)
workflow.add_node("parse_vendor_reply", parse_vendor_reply)
workflow.add_node("evaluate_partial_offer", evaluate_partial_offer)
workflow.add_node("find_alternate_vendor", find_alternate_vendor)
workflow.add_node("escalate_to_employee", escalate_to_employee)
workflow.add_node("finalize_order", finalize_order)

# Set Entry Point
workflow.set_entry_point("draft_order_message")

# Add Edges
workflow.add_edge("draft_order_message", "send_to_vendor")

workflow.add_conditional_edges(
    "parse_vendor_reply",
    route_by_reply_status,
    {
        "finalize_order": "finalize_order",
        "evaluate_partial_offer": "evaluate_partial_offer",
        "find_alternate_vendor": "find_alternate_vendor",
        "escalate_to_employee": "escalate_to_employee"
    }
)

workflow.add_conditional_edges(
    "evaluate_partial_offer",
    route_after_evaluating_partial,
    {
        "finalize_order": "finalize_order",
        "draft_order_message": "draft_order_message",
        "escalate_to_employee": "escalate_to_employee"
    }
)

workflow.add_conditional_edges(
    "find_alternate_vendor",
    route_after_alternate_search,
    {
        "draft_order_message": "draft_order_message",
        "escalate_to_employee": "escalate_to_employee"
    }
)

workflow.add_edge("finalize_order", END)
workflow.add_edge("escalate_to_employee", END)

# Compile Graph
procurement_graph = workflow.compile(checkpointer=memory_checkpointer)

# In-memory store for active graph states when thread_id isn't checked out by DB
STATE_STORE: Dict[str, ProcurementState] = {}
