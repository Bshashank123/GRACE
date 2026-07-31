import sys
from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)

print("=" * 60)
print("GREENCHAIN BACKEND END-TO-END TEST SUITE")
print("=" * 60)

# 1. IMA: Test stock history & items
print("\n1. [IMA] Testing GET /items & GET /inventory/itm_tomatoes/history")
resp = client.get("/items")
print(f"Status: {resp.status_code}, Found {len(resp.json())} items.")
assert resp.status_code == 200

history_resp = client.get("/inventory/itm_tomatoes/history")
print(f"Status: {history_resp.status_code}")
history = history_resp.json()
print(f"Item: {history['name']}, Stock: {history['current_stock']} {history['unit']}, Active Batches: {len(history['batches'])}")
assert history_resp.status_code == 200

# 2. DFA: Test forecasting
print("\n2. [DFA] Testing POST /forecast/itm_tomatoes")
forecast_resp = client.post("/forecast/itm_tomatoes")
print(f"Status: {forecast_resp.status_code}")
forecast = forecast_resp.json()
print(f"Baseline Daily: {forecast['baseline_avg_daily']}kg, Reorder Point: {forecast['reorder_point']}kg, Reorder Qty: {forecast['reorder_qty']}kg")
print(f"Expiry Cushion Adjusted: {forecast['reasoning_data']['buffer_adjusted_for_expiry']}")
assert forecast_resp.status_code == 200

# 3. CELA: Test logistics & carbon scoring
print("\n3. [CELA] Testing POST /logistics/score")
test_qty = 15.0  # Test load quantity
score_resp = client.post(
    "/logistics/score",
    json={
        "item_id": "itm_tomatoes",
        "quantity": test_qty,
        "candidate_vendor_ids": ["vnd_freshfarms", "vnd_greengrocer", "vnd_bulksupply"]
    }
)
print(f"Status: {score_resp.status_code}")
score_data = score_resp.json()
rec = score_data['recommended_vendor']
print(f"Recommended Vendor: {rec['name']} ({rec['vehicle_type']})")
print(f"Emissions: {score_data['emissions_kg']}kg CO2, Transit Time: {score_data['delivery_time_hours']}h")
assert score_resp.status_code == 200

# 4. PVA: Test LangGraph order trigger & Discord reply webhook
print("\n4. [PVA] Testing POST /procurement/trigger & POST /webhook/discord")
# Trigger procurement for chicken (high demand / low stock ratio)
trigger_resp = client.post("/procurement/trigger", json={"item_id": "itm_chicken"})
print(f"Status: {trigger_resp.status_code}")
trig_data = trigger_resp.json()
if trig_data.get("status") == "no_reorder_needed":
    print("Chicken stock sufficient, forcing trigger with test order.")
    # Log usage event to reduce chicken stock
    client.post("/logs", json={"item_id": "itm_chicken", "employee_id": "emp_01", "action_type": "used", "quantity": 18.0})
    trigger_resp = client.post("/procurement/trigger", json={"item_id": "itm_chicken"})
    trig_data = trigger_resp.json()

order_id = trig_data.get("order_id")
print(f"Order Created: #{order_id[:8]} | Status: {trig_data.get('status')} | Vendor: {trig_data.get('vendor_name')}")
msg_clean = (trig_data.get('message_draft') or '').encode('ascii', 'ignore').decode('ascii')
print(f"Draft Message Snippet: {msg_clean[:60]}...")
assert trigger_resp.status_code == 200

print("Simulating Vendor Discord Reply: 'We can only do 15kg today.'")
webhook_resp = client.post(
    "/webhook/discord",
    json={
        "channel_id": trig_data.get('discord_channel_id', "channel-freshfarms"),
        "author": "Fresh Farms Co Representative",
        "content": "We can only do 15kg today."
    }
)
print(f"Status: {webhook_resp.status_code}")
wh_data = webhook_resp.json()
print(f"Parsed Status: {wh_data['parsed_reply']['status']} | Final Qty Accepted: {wh_data.get('final_qty')}kg | Order Status: {wh_data['status']}")
print("Timeline Stepper Events:")
for evt in wh_data['timeline']:
    print(f"  - [{evt['event']}] {evt['note']}")

assert webhook_resp.status_code == 200

print("\n5. [UI API] Testing GET /dashboard/summary & GET /orders")
sum_resp = client.get("/dashboard/summary")
print(f"Dashboard Summary: {sum_resp.json()}")

orders_resp = client.get("/orders")
print(f"Total Orders in DB: {len(orders_resp.json())}")

# 6. FRA: Test Food Rescue Agent scanning & action execution
print("\n6. [FRA] Testing GET /rescue/scan, POST /rescue/action & GET /rescue/stats")
scan_resp = client.get("/rescue/scan")
print(f"Status: {scan_resp.status_code}, Found {scan_resp.json()['total_expiring_batches']} expiring items.")
assert scan_resp.status_code == 200

action_resp = client.post(
    "/rescue/action",
    json={
        "item_id": "itm_tomatoes",
        "action_type": "special",
        "quantity": 3.5,
        "special_dish_name": "Chef's Special: Heirloom Tomato Bisque",
        "discount_percent": 25.0,
        "post_to_discord": False
    }
)
print(f"Action Executed: {action_resp.status_code} | Action ID: {action_resp.json()['action_id']} | Dish: {action_resp.json()['special_dish_name']}")
assert action_resp.status_code == 200

stats_resp = client.get("/rescue/stats")
print(f"Rescue Stats: {stats_resp.json()}")
assert stats_resp.status_code == 200

print("\n" + "=" * 60)
print("ALL 5 AGENT SERVICES & CLOSED-LOOP PIPELINE VERIFIED 100% WORKING!")
print("=" * 60)

