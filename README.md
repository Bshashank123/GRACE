# GRACE — Green Restaurant Agentic Carbon Engine 🌿🤖

**GRACE** is an autonomous multi-agent platform designed for carbon-aware restaurant inventory management, demand forecasting, automated supplier purchasing, and food rescue operations.

---

## 🚀 Key Innovation & Project Idea

In commercial kitchens, inventory inefficiency leads to massive food spoilage and high carbon footprints (transportation fuel emissions + landfill methane emissions).

GRACE solves this with a **5-Agent Cooperative Intelligence Architecture**:

```mermaid
graph TD
    A[Kitchen Inventory & Batch Logs] -->|Stock Levels| IMA[1. IMA — Inventory Management Agent]
    IMA -->|FEFO & Stock Data| DFA[2. DFA — Demand Forecasting Agent]
    DFA -->|Reorder Requisitions| CELA[3. CELA — Carbon & Logistics Agent]
    CELA -->|Low-Carbon Vendors| PVA[4. PVA — Procurement Vendor Agent]
    PVA -->|Purchase Orders| Discord[Discord Vendor Servers]
    IMA -->|"Near-Expiry Alert (under 3 Days)"| FRA[5. FRA — Food Rescue Agent]
    FRA -->|Menu Specials / Food Bank| ZeroWaste[Zero-Landfill Diverted]
```

---

## 🤖 The 5 Multi-Agent System Core

| Agent | Module | Main Responsibilities |
| :--- | :--- | :--- |
| **IMA** | *Inventory Management Agent* | Tracks real-time stock levels using **FEFO (First-Expired-First-Out)** logic to prioritize burning down earliest expiring inventory batches first. |
| **DFA** | *Demand Forecasting Agent* | Computes dynamic reorder thresholds using rolling 7-day and 30-day consumption averages combined with safety buffers adjusted for batch expiry dates. |
| **CELA** | *Carbon & Logistics Agent* | Ranks suppliers based on distance, delivery speed, and carbon emission factors ($kg\ CO_2 / kg / km$) to favor electric fleet vehicles over diesel trucks. |
| **PVA** | *Procurement Vendor Agent* | Orchestrates purchase orders over Discord using LangGraph state machines and Groq LLMs to negotiate partial quantities and confirm deliveries in real-time. |
| **FRA** | *Food Rescue Agent* | Scans stock near expiry (<3 days) and formulates high-margin chef's specials or food bank donations to prevent landfill methane generation. |

---

## 🛠️ Technology Stack

- **Frontend**: React 18, Vite, TailwindCSS 3.4, Lucide React Icons
- **Backend**: FastAPI (Python 3.10+), SQLAlchemy, SQLite
- **AI / Agentic Logic**: Groq LLM API (`llama-3.3-70b-versatile`), LangGraph state machine patterns, HTTPX
- **Integrations**: Discord Server Bot Webhooks

---

## 📦 Installation & Setup

### Prerequisites
- Python 3.10+
- Node.js 18+

### 1. Backend Setup
```bash
cd backend
python -m venv venv
# On Windows:
venv\Scripts\activate
# On Linux/macOS:
source venv/bin/activate

pip install -r requirements.txt
python run.py
```
*Backend runs on `http://127.0.0.1:8000` (Swagger UI at `/docs`).*

### 2. Frontend Setup
```bash
cd frontend
npm install
npm run dev
```
*Frontend runs on `http://localhost:3000`.*

---

## ⚡ API Endpoints Quick Reference

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/items` | Retrieve active inventory items & batch stock |
| `POST` | `/logs` | Record kitchen usage, spoilage, or batch receipt |
| `POST` | `/forecast/{item_id}` | Generate DFA reorder recommendation |
| `POST` | `/logistics/score` | CELA vendor ranking by CO₂ footprint |
| `POST` | `/procurement/trigger` | Trigger PVA auto-procurement flow |
| `GET` | `/rescue/scan` | FRA inventory scan for near-expiry batches |
| `POST` | `/rescue/action` | Execute rescue action (Menu Special / Donation) |
