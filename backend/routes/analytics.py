"""Analytics and CSV export endpoints."""

from __future__ import annotations

import sqlite3

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import Response

from backend import models
from backend.database import get_db
from backend.services.analytics import build_analytics
from backend.services.exporter import (
    export_assignments_csv,
    export_routes_csv,
    export_summary_csv,
)

router = APIRouter(prefix="/api", tags=["Analytics & Export"])


@router.get("/analytics")
def get_analytics(conn: sqlite3.Connection = Depends(get_db)):
    return build_analytics(conn)


@router.get("/export")
def export_results(
    export_type: str = Query(default="routes", alias="type", pattern="^(routes|assignments|summary)$"),
    conn: sqlite3.Connection = Depends(get_db),
):
    latest = models.get_latest_optimization_run(conn)
    if not latest or not latest.get("feasible"):
        raise HTTPException(
            status_code=404,
            detail="No feasible optimization results available to export. Run optimization first.",
        )

    if export_type == "routes":
        csv_text = export_routes_csv(latest)
        filename = "routeopt_optimized_routes.csv"
    elif export_type == "assignments":
        csv_text = export_assignments_csv(latest)
        filename = "routeopt_vehicle_assignments.csv"
    else:
        csv_text = export_summary_csv(latest)
        filename = "routeopt_optimization_summary.csv"

    return Response(
        content=csv_text,
        media_type="text/csv",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
