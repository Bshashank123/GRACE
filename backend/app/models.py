import datetime
import uuid
from sqlalchemy import Column, String, Float, Integer, Date, DateTime, Text, JSON, ForeignKey
from sqlalchemy.orm import relationship
from .database import Base

def generate_uuid():
    return str(uuid.uuid4())

class Employee(Base):
    __tablename__ = "employees"

    id = Column(String(64), primary_key=True, default=generate_uuid)
    name = Column(String(255), nullable=False)
    role = Column(String(64), nullable=False)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

class Vendor(Base):
    __tablename__ = "vendors"

    id = Column(String(64), primary_key=True, default=generate_uuid)
    name = Column(String(255), nullable=False)
    discord_channel_id = Column(String(64), nullable=False)
    discord_channel_name = Column(String(128), nullable=True)  # Public-facing channel name
    distance_km = Column(Float, nullable=False)
    vehicle_type = Column(String(64), nullable=False)
    emission_factor = Column(Float, nullable=False)  # kg CO2 / kg load / km
    avg_speed_kmh = Column(Float, default=35.0)
    contact_note = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

class Item(Base):
    __tablename__ = "items"

    id = Column(String(64), primary_key=True, default=generate_uuid)
    name = Column(String(255), nullable=False)
    unit = Column(String(32), nullable=False)
    category = Column(String(64), nullable=False)
    min_threshold = Column(Float, default=0.0)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    batches = relationship("Batch", back_populates="item")
    logs = relationship("ConsumptionLog", back_populates="item")

class Batch(Base):
    __tablename__ = "batches"

    id = Column(String(64), primary_key=True, default=generate_uuid)
    item_id = Column(String(64), ForeignKey("items.id"), nullable=False)
    vendor_id = Column(String(64), ForeignKey("vendors.id"), nullable=True)
    quantity = Column(Float, nullable=False)
    expiry_date = Column(Date, nullable=False)
    received_date = Column(Date, default=datetime.date.today)
    status = Column(String(32), default="active")  # active, expired, depleted
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    item = relationship("Item", back_populates="batches")

class ConsumptionLog(Base):
    __tablename__ = "consumption_logs"

    id = Column(String(64), primary_key=True, default=generate_uuid)
    item_id = Column(String(64), ForeignKey("items.id"), nullable=False)
    batch_id = Column(String(64), ForeignKey("batches.id"), nullable=True)
    employee_id = Column(String(64), ForeignKey("employees.id"), nullable=False)
    action_type = Column(String(32), nullable=False)  # received, used, wasted
    quantity = Column(Float, nullable=False)
    note = Column(Text, nullable=True)
    logged_at = Column(DateTime, default=datetime.datetime.utcnow)

    item = relationship("Item", back_populates="logs")

class Order(Base):
    __tablename__ = "orders"

    id = Column(String(64), primary_key=True, default=generate_uuid)
    item_id = Column(String(64), ForeignKey("items.id"), nullable=False)
    vendor_id = Column(String(64), ForeignKey("vendors.id"), nullable=False)
    requested_qty = Column(Float, nullable=False)
    final_qty = Column(Float, nullable=True)
    status = Column(String(32), default="pending")  # pending, confirmed, escalated, rejected
    negotiation_round = Column(Integer, default=0)
    expected_delivery_date = Column(Date, nullable=True)
    emissions_kg = Column(Float, nullable=True)
    timeline = Column(JSON, default=list)  # list of {event, note, timestamp}
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow)

class RescueAction(Base):
    __tablename__ = "rescue_actions"

    id = Column(String(64), primary_key=True, default=generate_uuid)
    item_id = Column(String(64), ForeignKey("items.id"), nullable=False)
    batch_id = Column(String(64), ForeignKey("batches.id"), nullable=True)
    action_type = Column(String(32), nullable=False)  # special, donation, kitchen_prep
    quantity = Column(Float, nullable=False)
    special_dish_name = Column(String(255), nullable=True)
    discount_percent = Column(Float, nullable=True)
    donation_partner = Column(String(255), nullable=True)
    co2e_prevented_kg = Column(Float, default=0.0)
    financial_value_saved = Column(Float, default=0.0)
    status = Column(String(32), default="active")  # active, completed
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    item = relationship("Item")
    batch = relationship("Batch")

