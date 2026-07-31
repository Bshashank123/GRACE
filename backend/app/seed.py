import datetime
import random
from .database import engine, Base, SessionLocal
from .models import Employee, Vendor, Item, Batch, ConsumptionLog, Order, RescueAction

def seed_database():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)

    db = SessionLocal()

    try:
        print("Seeding database...")


        # 1. Employees
        emp1 = Employee(id="emp_01", name="Chef Mario", role="Head Chef")
        emp2 = Employee(id="emp_02", name="Sarah Jenkins", role="General Manager")
        emp3 = Employee(id="emp_03", name="Alex Rivera", role="Kitchen Assistant")
        db.add_all([emp1, emp2, emp3])
        db.commit()

        # 2. Vendors
        v1 = Vendor(
            id="vnd_freshfarms",
            name="Fresh Farms Co",
            discord_channel_id="1532391283157631076",
            discord_channel_name="#farm-fresh",
            distance_km=12.0,
            vehicle_type="small_diesel_van",
            emission_factor=0.15,
            avg_speed_kmh=35.0,
            contact_note="Local organic produce supplier"
        )
        v2 = Vendor(
            id="vnd_greengrocer",
            name="Green Grocer Ltd",
            discord_channel_id="1532391349222113413",
            discord_channel_name="#greengrose",
            distance_km=6.5,
            vehicle_type="electric_van",
            emission_factor=0.04,
            avg_speed_kmh=30.0,
            contact_note="Zero-emission electric delivery fleet"
        )
        v3 = Vendor(
            id="vnd_bulksupply",
            name="Bulk Supply Distributors",
            discord_channel_id="1532391368733884416",
            discord_channel_name="#bulk",
            distance_km=28.0,
            vehicle_type="diesel_truck",
            emission_factor=0.35,
            avg_speed_kmh=45.0,
            contact_note="High capacity regional food distributor"
        )
        db.add_all([v1, v2, v3])
        db.commit()

        # 3. Items
        items_data = [
            {"id": "itm_tomatoes", "name": "Roma Tomatoes", "unit": "kg", "category": "Produce", "min_threshold": 10.0},
            {"id": "itm_onions", "name": "Yellow Onions", "unit": "kg", "category": "Produce", "min_threshold": 8.0},
            {"id": "itm_chicken", "name": "Chicken Breast", "unit": "kg", "category": "Poultry", "min_threshold": 15.0},
            {"id": "itm_rice", "name": "Basmati Rice", "unit": "kg", "category": "Grains", "min_threshold": 20.0},
            {"id": "itm_milk", "name": "Whole Milk", "unit": "L", "category": "Dairy", "min_threshold": 12.0},
            {"id": "itm_oil", "name": "Extra Virgin Olive Oil", "unit": "L", "category": "Oils", "min_threshold": 5.0},
        ]

        item_objs = []
        for d in items_data:
            item = Item(**d)
            db.add(item)
            item_objs.append(item)
        db.commit()

        # 4. Batches & Expiries
        today = datetime.date.today()

        batches_data = [
            # Tomatoes
            Batch(id="batch_tom_01", item_id="itm_tomatoes", vendor_id=v1.id, quantity=8.5, expiry_date=today + datetime.timedelta(days=2), received_date=today - datetime.timedelta(days=3), status="active"),
            Batch(id="batch_tom_02", item_id="itm_tomatoes", vendor_id=v2.id, quantity=12.0, expiry_date=today + datetime.timedelta(days=5), received_date=today - datetime.timedelta(days=1), status="active"),

            # Onions
            Batch(id="batch_oni_01", item_id="itm_onions", vendor_id=v3.id, quantity=18.0, expiry_date=today + datetime.timedelta(days=12), received_date=today - datetime.timedelta(days=5), status="active"),

            # Chicken
            Batch(id="batch_chk_01", item_id="itm_chicken", vendor_id=v1.id, quantity=6.0, expiry_date=today + datetime.timedelta(days=1), received_date=today - datetime.timedelta(days=4), status="active"),
            Batch(id="batch_chk_02", item_id="itm_chicken", vendor_id=v1.id, quantity=15.0, expiry_date=today + datetime.timedelta(days=4), received_date=today - datetime.timedelta(days=1), status="active"),

            # Rice
            Batch(id="batch_ric_01", item_id="itm_rice", vendor_id=v3.id, quantity=45.0, expiry_date=today + datetime.timedelta(days=90), received_date=today - datetime.timedelta(days=10), status="active"),

            # Milk
            Batch(id="batch_mlk_01", item_id="itm_milk", vendor_id=v2.id, quantity=5.0, expiry_date=today + datetime.timedelta(days=1), received_date=today - datetime.timedelta(days=4), status="active"),
            Batch(id="batch_mlk_02", item_id="itm_milk", vendor_id=v2.id, quantity=14.0, expiry_date=today + datetime.timedelta(days=6), received_date=today - datetime.timedelta(days=1), status="active"),

            # Oil
            Batch(id="batch_oil_01", item_id="itm_oil", vendor_id=v3.id, quantity=10.0, expiry_date=today + datetime.timedelta(days=120), received_date=today - datetime.timedelta(days=15), status="active"),
        ]

        db.add_all(batches_data)
        db.commit()

        # 5. 14-day Consumption Logs
        print("Generating 14 days of realistic consumption logs...")

        base_usage = {
            "itm_tomatoes": 8.0,
            "itm_onions": 5.0,
            "itm_chicken": 10.0,
            "itm_rice": 6.0,
            "itm_milk": 7.5,
            "itm_oil": 1.5,
        }

        for day_offset in range(14, 0, -1):
            log_date = datetime.datetime.utcnow() - datetime.timedelta(days=day_offset)

            for item_id, base_qty in base_usage.items():
                # Add slight daily variation
                variation = random.uniform(0.85, 1.25)
                used_qty = round(base_qty * variation, 2)

                # Occasional small waste (1 in 3 chance)
                wasted_qty = round(random.uniform(0.2, 0.8), 2) if random.random() < 0.3 else 0.0

                log_used = ConsumptionLog(
                    item_id=item_id,
                    employee_id=random.choice([emp1.id, emp2.id, emp3.id]),
                    action_type="used",
                    quantity=used_qty,
                    note="Standard daily kitchen usage",
                    logged_at=log_date
                )
                db.add(log_used)

                if wasted_qty > 0:
                    log_wasted = ConsumptionLog(
                        item_id=item_id,
                        employee_id=random.choice([emp1.id, emp2.id, emp3.id]),
                        action_type="wasted",
                        quantity=wasted_qty,
                        note="Minor prep trim / spoilage",
                        logged_at=log_date
                    )
                    db.add(log_wasted)

        db.commit()

        # 6. Initial Sample Orders
        sample_order = Order(
            id="ord_demo_01",
            item_id="itm_tomatoes",
            vendor_id=v2.id,
            requested_qty=18.5,
            final_qty=18.5,
            status="confirmed",
            negotiation_round=0,
            expected_delivery_date=today + datetime.timedelta(days=1),
            emissions_kg=1.82,
            timeline=[
                {"event": "drafted", "note": "Drafted order for 18.5kg Tomatoes", "timestamp": (datetime.datetime.utcnow() - datetime.timedelta(hours=2)).isoformat()},
                {"event": "sent", "note": "Sent message to Green Grocer Ltd channel", "timestamp": (datetime.datetime.utcnow() - datetime.timedelta(hours=2)).isoformat()},
                {"event": "vendor_replied", "note": "Vendor confirmed full availability", "timestamp": (datetime.datetime.utcnow() - datetime.timedelta(hours=1)).isoformat()},
                {"event": "confirmed", "note": "Order confirmed for 18.5kg", "timestamp": (datetime.datetime.utcnow() - datetime.timedelta(hours=1)).isoformat()}
            ]
        )
        db.add(sample_order)

        # 7. Initial Sample Food Rescue Actions
        sample_rescue_1 = RescueAction(
            id="res_demo_01",
            item_id="itm_tomatoes",
            batch_id="batch_tom_01",
            action_type="special",
            quantity=5.0,
            special_dish_name="Chef's Special: Heirloom Tomato Bisque",
            discount_percent=25.0,
            co2e_prevented_kg=12.5,
            financial_value_saved=42.50,
            status="completed",
            notes="Featured as dinner special; 100% sold through",
            created_at=datetime.datetime.utcnow() - datetime.timedelta(days=1)
        )
        sample_rescue_2 = RescueAction(
            id="res_demo_02",
            item_id="itm_milk",
            batch_id="batch_mlk_01",
            action_type="donation",
            quantity=4.0,
            donation_partner="City Harvest Food Rescue",
            co2e_prevented_kg=10.0,
            financial_value_saved=34.00,
            status="completed",
            notes="Dispatched to City Harvest shelter pickup",
            created_at=datetime.datetime.utcnow() - datetime.timedelta(hours=12)
        )
        db.add_all([sample_rescue_1, sample_rescue_2])
        db.commit()

        print("Database seeded successfully!")


    except Exception as e:
        db.rollback()
        print(f"Error seeding database: {e}")
        raise
    finally:
        db.close()

if __name__ == "__main__":
    seed_database()
