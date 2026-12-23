"""Route optimization and saved routes endpoints."""

from __future__ import annotations

import sqlite3

from fastapi import APIRouter, Depends, Query

from backend import models
from backend.database import get_db
from backend.schemas import OptimizeRequest
from backend.services.optimizer import solve_mdcvrp

router = APIRouter(prefix="/api", tags=["Optimization"])


@router.post("/optimize")
def optimize_routes(payload: OptimizeRequest, conn: sqlite3.Connection = Depends(get_db)):
    depots = models.list_depots(conn)
    customers = models.list_customers(conn)
    vehicles = models.list_vehicles(conn)

    result = solve_mdcvrp(
        depots=depots,
        customers=customers,
        vehicles=vehicles,
        time_limit_seconds=payload.time_limit_seconds,
        use_osrm=payload.use_osrm,
        fetch_geometry=payload.use_osrm,
        service_time_minutes=payload.service_time_minutes,
    )
    run_id = models.save_optimization_run(conn, result, label=payload.label)
    result["run_id"] = run_id
    result["label"] = payload.label
    return result


@router.get("/routes")
def get_routes(conn: sqlite3.Connection = Depends(get_db)):
    latest = models.get_latest_optimization_run(conn)
    if not latest:
        return {
            "status": "NOT_RUN",
            "feasible": False,
            "message": "No optimization has been executed yet. Load data and click Optimize Routes.",
            "errors": [],
            "distance_source": "none",
            "routes": [],
            "allocations": [],
            "depot_summary": [],
            "comparison": None,
            "summary": None,
        }
    return latest


@router.get("/routes/history")
def get_route_history(
    limit: int = Query(default=15, ge=1, le=50),
    conn: sqlite3.Connection = Depends(get_db),
):
    return models.list_optimization_runs(conn, limit=limit)
