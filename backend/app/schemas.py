from typing import List, Optional, Any
from pydantic import BaseModel, Field

# Log Schemas
class LogCreate(BaseModel):
    item_id: str
    employee_id: str
    action_type: str  # received, used, wasted
    quantity: float
    batch_expiry_date: Optional[str] = None
    vendor_id: Optional[str] = None
    note: Optional[str] = None

class LogResponse(BaseModel):
    log_id: str
    status: str
    item_id: str
    quantity: float
    action_type: str
    timestamp: str

# Inventory Schemas
class BatchSchema(BaseModel):
    batch_id: str
    quantity: float
    expiry_date: str

class DailyConsumption(BaseModel):
    date: str
    used: float
    wasted: float

class ItemCreate(BaseModel):
    id: str
    name: str
    unit: str
    category: str
    min_threshold: float = 10.0

class MinThresholdUpdate(BaseModel):
    min_threshold: float

class InventoryItemHistory(BaseModel):
    item_id: str
    name: str
    unit: str
    current_stock: float
    min_threshold: float = 10.0
    consumption: List[DailyConsumption]
    batches: List[BatchSchema]

# Forecast Schemas (DFA)
class ConsumptionRecordInput(BaseModel):
    date: str
    used: float
    wasted: float

class BatchInput(BaseModel):
    batch_id: str
    quantity: float
    expiry_date: str

class ForecastRequest(BaseModel):
    consumption_history: List[ConsumptionRecordInput]
    current_stock: float
    batches: List[BatchInput]
    days_until_next_cycle: int = 2

class ForecastReasoning(BaseModel):
    avg_7day: float
    avg_30day: float
    days_until_next_cycle: int
    safety_buffer: float
    nearest_expiry_date: Optional[str] = None
    days_until_nearest_expiry: Optional[int] = None
    buffer_adjusted_for_expiry: bool

class ForecastResponse(BaseModel):
    item_id: str
    baseline_avg_daily: float
    reorder_point: float
    reorder_qty: float
    reasoning_data: ForecastReasoning

# Logistics & Carbon Schemas (CELA)
class LogisticsScoreRequest(BaseModel):
    item_id: str
    quantity: float
    candidate_vendor_ids: List[str]

class VendorOption(BaseModel):
    vendor_id: str
    name: str
    emissions_kg: float
    delivery_time_hours: float
    score: float

class RecommendedVendor(BaseModel):
    vendor_id: str
    name: str
    distance_km: float
    vehicle_type: str
    emission_factor: float

class LogisticsScoreResponse(BaseModel):
    recommended_vendor: RecommendedVendor
    emissions_kg: float
    delivery_time_hours: float
    ranked_options: List[VendorOption]

# Order & Procurement Schemas
class ExpectedOrderCreate(BaseModel):
    item_id: str
    vendor_id: str
    quantity: float
    expected_delivery: str

class TimelineEvent(BaseModel):
    event: str
    note: Optional[str] = None
    timestamp: str

class OrderSchema(BaseModel):
    order_id: str
    item_id: str
    item_name: str
    vendor_id: str
    vendor_name: str
    requested_qty: float
    final_qty: Optional[float] = None
    status: str
    negotiation_round: int
    emissions_kg: Optional[float] = None
    created_at: str
    updated_at: str
    timeline: List[TimelineEvent]

class ProcurementTriggerRequest(BaseModel):
    item_id: str

class DiscordWebhookPayload(BaseModel):
    channel_id: str
    author: str
    content: str

class DashboardSummaryResponse(BaseModel):
    items_near_expiry: List[dict]
    pending_orders_count: int
    carbon_saved_kg_month: float
    waste_kg_month: float
    food_rescued_kg_month: Optional[float] = 0.0
    meals_saved_month: Optional[float] = 0.0

# Food Rescue Schemas (FRA)
class RescueRecommendation(BaseModel):
    batch_id: str
    item_id: str
    item_name: str
    quantity: float
    unit: str
    expiry_date: str
    days_until_expiry: int
    at_risk_qty: float
    recommended_action: str  # special, donation, kitchen_prep
    special_dish_name: Optional[str] = None
    discount_percent: Optional[float] = None
    recipe_notes: Optional[str] = None
    donation_partner: Optional[str] = None
    estimated_co2e_prevented: float
    estimated_financial_value: float

class RescueScanResponse(BaseModel):
    total_expiring_batches: int
    expiring_items: List[RescueRecommendation]

class RescueActionCreate(BaseModel):
    item_id: str
    batch_id: Optional[str] = None
    action_type: str  # special, donation, kitchen_prep
    quantity: float
    special_dish_name: Optional[str] = None
    discount_percent: Optional[float] = None
    donation_partner: Optional[str] = None
    notes: Optional[str] = None
    post_to_discord: Optional[bool] = False

class RescueActionSchema(BaseModel):
    action_id: str
    item_id: str
    item_name: str
    batch_id: Optional[str] = None
    action_type: str
    quantity: float
    unit: str
    special_dish_name: Optional[str] = None
    discount_percent: Optional[float] = None
    donation_partner: Optional[str] = None
    co2e_prevented_kg: float
    financial_value_saved: float
    status: str
    created_at: str

class RescueStatsResponse(BaseModel):
    total_rescued_kg: float
    total_meals_saved: float
    total_co2e_prevented_kg: float
    total_dollars_saved: float
    actions_count: int

