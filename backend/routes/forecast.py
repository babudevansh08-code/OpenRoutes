"""Optional Phase 7: Demand forecasting endpoints (LightGBM)."""

from __future__ import annotations

import sqlite3

from fastapi import APIRouter, Depends

from backend import models
from backend.database import get_db
from backend.schemas import ForecastRequest
from backend.services.forecast import LIGHTGBM_AVAILABLE, run_demand_forecast

router = APIRouter(prefix="/api/forecast", tags=["Demand Forecasting (Optional)"])


@router.get("/status")
def forecast_status():
    return {
        "lightgbm_available": LIGHTGBM_AVAILABLE,
        "data_source": "synthetic",
    }


@router.post("")
def generate_forecast(payload: ForecastRequest, conn: sqlite3.Connection = Depends(get_db)):
    customers = models.list_customers(conn)
    depots = models.list_depots(conn)
    result = run_demand_forecast(
        customers=customers,
        depots=depots,
        days_history=payload.days_history,
        horizon_days=payload.horizon_days,
    )
    if payload.apply_to_customers and result.get("available") and result.get("predictions"):
        for pred in result["predictions"]:
            models.update_customer(
                conn,
                pred["customer_id"],
                {"demand": int(pred["predicted_demand"])},
            )
        result["applied_to_customers"] = True
        result["message"] += " Applied predicted demands to customer records."
    else:
        result["applied_to_customers"] = False
    return result
