# RouteOpt AI — Demand Forecasting & Multi-Depot CVRP with Leased and Spot Vehicles

**RouteOpt AI** is a complete, open-source multi-depot vehicle routing optimization platform built for logistics operations and hackathon demonstrations. It combines **Google OR-Tools** (MD-CVRP with leased vs. spot fleet cost modeling), **OSRM** road distances (with Haversine fallback), **LightGBM** demand forecasting (clearly labelled synthetic history), **FastAPI + SQLite**, and a responsive **React + Tailwind CSS + Leaflet / OpenStreetMap** dashboard.

## Architecture

```
Input Data (Manual Entry / CSV Upload / Sample Demo Dataset)
                        ↓
   Data Validation & Feasibility Pre-Checks (Pydantic + Python)
                        ↓
  Distance Matrix (OSRM Driving API + Haversine Fallback)
                        ↓
   Google OR-Tools MD-CVRP Engine (Variable + Fixed Fleet Cost)
                        ↓
   Leased vs. Spot Allocation & Baseline Comparison
                        ↓
       FastAPI REST API + SQLite Persistence
                        ↓
   React + Tailwind CSS + Leaflet / OpenStreetMap Dashboard
```

*Optional AI pipeline (kept separate from core optimizer):*
```
Synthetic Historical Demand → Feature Engineering (lags, rolling mean, calendar, holiday, depot lag) → LightGBM Forecast → Fleet Capacity Check → Apply & Re-Optimize
```

## Key Features

- **Multi-Depot & Heterogeneous Fleet**: Supports multiple warehouse depots, varied vehicle capacities, `cost_per_km`, `fixed_cost`, `ownership_type` (`leased` vs. `spot`), and availability toggles.
- **Real OR-Tools Optimization**: Per-vehicle cost callbacks (`distance × cost_per_km`) plus `SetFixedCostOfVehicle(fixed_cost)` so OR-Tools genuinely chooses optimal leased vs. spot fleet assignments and route sequences. Guarantees every customer is served once with zero capacity violations.
- **Leased vs. Spot Cost Comparison**: Side-by-side breakdown of vehicles used, distance, variable cost, fixed dispatch/hire cost, load/capacity, average utilization, and cost share.
- **Baseline Comparison (Honest Metrics)**: Compares OR-Tools results against a deterministic capacity-respecting sequential baseline using the exact same distance matrix and cost rules.
- **Interactive Map (Leaflet + OpenStreetMap)**: Distinct depot badges, color-coded vehicle routes, directional route arrows, numbered stop pins, detail popups, per-vehicle show/hide toggles, and clear OSRM / Haversine fallback badges.
- **Full CRUD & CSV Import/Export**: Add, edit, and delete depots, customers, and vehicles; upload CSVs; and export optimized routes, customer assignments, and summary reports as CSV.
- **Scenario Testing Sandbox**: Inline edits to customer demands, vehicle capacities, availability, and leased/spot toggles, plus quick-add urgent orders and run-by-run history comparison.
- **Demand Forecasting (LightGBM)**: Clearly labelled **synthetic historical data** with MAE, RMSE, MAPE, feature importance, 21-day demand trend, fleet capacity coverage check, and one-click "Apply & Re-Optimize".

## Data Sources Clearly Distinguished

- **Core Routing Results**: Real outputs computed by Google OR-Tools and OSRM (or Haversine fallback when OSRM is unavailable).
- **Sample Dataset (`data/*.csv`)**: Realistic synthetic Bengaluru logistics scenario (3 depots, 18 customers, 6 vehicles: 3 leased + 3 spot).
- **Demand Forecast History**: Reproducible **synthetic** daily history generated from current customer demands with weekly, seasonal, and holiday multipliers — explicitly badged `SYNTHETIC HISTORICAL DATA` in the UI and API (`data_source: "synthetic"`).

## Local Setup & Execution (Windows)

### Prerequisites
- Python 3.10+ (verified on Python 3.14.2)
- Node.js LTS (verified at `C:\Program Files\nodejs\`, Node `v26.15.1` / npm `11.21.3`)

> If `node` is not in your global `PATH`, add `C:\Program Files\nodejs` to your shell `PATH` or double-click `start-frontend.bat` (which adds it automatically for that session).

### 1. Start Backend (`http://127.0.0.1:8000`)

```powershell
cd "C:\Users\bathini roshini\.gemini\antigravity\scratch\RouteOpt-AI"
python -m pip install -r backend\requirements.txt
python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000 --reload
```

Or double-click **`start-backend.bat`**. Interactive Swagger docs: `http://127.0.0.1:8000/docs`.

### 2. Start Frontend (`http://127.0.0.1:5173`)

```powershell
cd "C:\Users\bathini roshini\.gemini\antigravity\scratch\RouteOpt-AI\frontend"
npm install
npm run dev
```

Or double-click **`start-frontend.bat`**.

### 3. Build for Production

```powershell
cd "C:\Users\bathini roshini\.gemini\antigravity\scratch\RouteOpt-AI\frontend"
npm run build
```

### 4. Run Automated Tests

```powershell
cd "C:\Users\bathini roshini\.gemini\antigravity\scratch\RouteOpt-AI"
python -m pytest tests -v
```

## Main API Endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/api/health` | Health check |
| `GET/POST/PUT/DELETE` | `/api/depots` | Manage distribution depots |
| `GET/POST/PUT/DELETE` | `/api/customers` | Manage customer delivery stops |
| `GET/POST/PUT/DELETE` | `/api/vehicles` | Manage leased & spot fleet |
| `POST` | `/api/demo-data` | Load sample Bengaluru dataset (`data/*.csv`) |
| `POST` | `/api/upload` | Upload depots, customers, or vehicles CSV |
| `POST` | `/api/optimize` | Run OR-Tools MD-CVRP optimizer |
| `GET` | `/api/routes` | Fetch latest optimization result |
| `GET` | `/api/routes/history` | List past optimization runs |
| `GET` | `/api/analytics` | KPIs, baseline, fleet comparison, depot breakdown |
| `GET` | `/api/export?type=routes\|assignments\|summary` | Download results as CSV |
| `GET` | `/api/forecast/status` | Check LightGBM availability |
| `POST` | `/api/forecast` | Run LightGBM demand forecast (synthetic data) |

## Live Hackathon Demo Flow

1. Open **`http://127.0.0.1:5173`**
2. Click **Load Demo Data** (3 depots, 18 customers, 3 leased + 3 spot vehicles)
3. Click **Optimize Routes** — inspect color-coded routes, arrows, and depot/customer markers on the map
4. Review **Before vs. After**, **Vehicle Utilization**, and **Leased vs. Spot Vehicle Cost Comparison**
5. Toggle individual route chips on the map and click markers for stop details
6. Open **Demand Forecast** → click **Predict Demand** → inspect capacity coverage banner → click **Apply & Re-Optimize**
7. Open **Scenario Testing** → disable a vehicle or flip **Leased ↔ Spot** → click **Re-Optimize & Compare**
8. Export **Routes**, **Assignments**, or **Summary** CSV
