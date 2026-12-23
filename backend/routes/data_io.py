"""CSV upload and demo dataset loader endpoints."""

from __future__ import annotations

import sqlite3
from typing import Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status

from backend import models
from backend.database import get_db
from backend.services.demo_data import (
    load_csv_bytes,
    load_demo_dataset,
    parse_customers_df,
    parse_depots_df,
    parse_vehicles_df,
)
from backend.services.validation import validate_entities

router = APIRouter(prefix="/api", tags=["Data Import"])


@router.post("/demo-data")
def load_demo_data(conn: sqlite3.Connection = Depends(get_db)):
    try:
        depots, customers, vehicles = load_demo_dataset()
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to load sample CSV files: {exc}",
        )
    errors = validate_entities(depots, customers, vehicles)
    if errors:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="; ".join(errors))

    models.replace_all_data(conn, depots, customers, vehicles)
    return {
        "loaded": True,
        "message": (
            f"Loaded {len(depots)} depots, {len(customers)} customers, and "
            f"{len(vehicles)} vehicles from the sample Bengaluru logistics dataset."
        ),
        "counts": {
            "depots": len(depots),
            "customers": len(customers),
            "vehicles": len(vehicles),
        },
    }


@router.post("/upload")
async def upload_csv_data(
    depots_file: Optional[UploadFile] = File(default=None),
    customers_file: Optional[UploadFile] = File(default=None),
    vehicles_file: Optional[UploadFile] = File(default=None),
    entity_type: Optional[str] = Form(default=None),
    file: Optional[UploadFile] = File(default=None),
    conn: sqlite3.Connection = Depends(get_db),
):
    """Upload one or more CSV datasets (depots, customers, vehicles)."""
    if file is not None and entity_type:
        etype = entity_type.strip().lower()
        if etype == "depots":
            depots_file = file
        elif etype == "customers":
            customers_file = file
        elif etype == "vehicles":
            vehicles_file = file
        else:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="entity_type must be one of: depots, customers, vehicles.",
            )

    if not any([depots_file, customers_file, vehicles_file]):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Please provide at least one CSV file (depots, customers, or vehicles).",
        )

    depots = models.list_depots(conn)
    customers = models.list_customers(conn)
    vehicles = models.list_vehicles(conn)

    try:
        if depots_file is not None:
            raw = await depots_file.read()
            depots = parse_depots_df(load_csv_bytes(raw))
        if customers_file is not None:
            raw = await customers_file.read()
            customers = parse_customers_df(load_csv_bytes(raw))
        if vehicles_file is not None:
            raw = await vehicles_file.read()
            vehicles = parse_vehicles_df(load_csv_bytes(raw))
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Failed to parse uploaded CSV file: {exc}",
        )

    # Validate records for whichever tables are populated or being updated
    if depots and customers and vehicles:
        errors = validate_entities(depots, customers, vehicles)
        if errors:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail={"message": "CSV validation failed.", "errors": errors},
            )
    else:
        # Validate individual uploaded sets cleanly even if others are not yet loaded
        errors = []
        if depots_file is not None:
            for i, d in enumerate(depots):
                if not d.get("depot_id") or d.get("latitude") is None or d.get("longitude") is None:
                    errors.append(f"Depot row {i + 1}: missing required field or coordinate.")
        if customers_file is not None:
            for i, c in enumerate(customers):
                if not c.get("customer_id") or c.get("latitude") is None or c.get("longitude") is None or not c.get("demand"):
                    errors.append(f"Customer row {i + 1}: missing required field or coordinate.")
        if vehicles_file is not None:
            for i, v in enumerate(vehicles):
                if not v.get("vehicle_id") or not v.get("capacity") or not v.get("depot_id"):
                    errors.append(f"Vehicle row {i + 1}: missing required field.")
        if errors:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail={"message": "CSV validation failed.", "errors": errors},
            )

    try:
        conn.execute("DELETE FROM optimization_runs")
        if vehicles_file is not None:
            conn.execute("DELETE FROM vehicles")
        if depots_file is not None:
            if vehicles_file is None:
                # Re-validate foreign key compatibility before wiping depots
                depot_ids = {d["depot_id"] for d in depots}
                missing = [v["vehicle_id"] for v in vehicles if v["depot_id"] not in depot_ids]
                if missing:
                    conn.rollback()
                    raise HTTPException(
                        status_code=status.HTTP_400_BAD_REQUEST,
                        detail=f"Cannot replace depots: existing vehicles reference missing depot IDs ({', '.join(missing)}).",
                    )
                conn.execute("DELETE FROM vehicles")
            conn.execute("DELETE FROM depots")
            conn.executemany(
                "INSERT INTO depots (depot_id, name, latitude, longitude) VALUES (?, ?, ?, ?)",
                [(d["depot_id"], d["name"], float(d["latitude"]), float(d["longitude"])) for d in depots],
            )
            if vehicles_file is None and vehicles:
                conn.executemany(
                    "INSERT INTO vehicles (vehicle_id, capacity, depot_id, cost_per_km, fixed_cost, ownership_type, available) "
                    "VALUES (?, ?, ?, ?, ?, ?, ?)",
                    [
                        (
                            v["vehicle_id"],
                            int(v["capacity"]),
                            v["depot_id"],
                            float(v["cost_per_km"]),
                            float(v.get("fixed_cost", 0.0)),
                            str(v.get("ownership_type", "leased")).lower(),
                            1 if v.get("available", True) else 0,
                        )
                        for v in vehicles
                    ],
                )
        if customers_file is not None:
            conn.execute("DELETE FROM customers")
            conn.executemany(
                "INSERT INTO customers (customer_id, name, latitude, longitude, demand) VALUES (?, ?, ?, ?, ?)",
                [(c["customer_id"], c["name"], float(c["latitude"]), float(c["longitude"]), int(c["demand"])) for c in customers],
            )
        if vehicles_file is not None:
            conn.executemany(
                "INSERT INTO vehicles (vehicle_id, capacity, depot_id, cost_per_km, fixed_cost, ownership_type, available) "
                "VALUES (?, ?, ?, ?, ?, ?, ?)",
                [
                    (
                        v["vehicle_id"],
                        int(v["capacity"]),
                        v["depot_id"],
                        float(v["cost_per_km"]),
                        float(v.get("fixed_cost", 0.0)),
                        str(v.get("ownership_type", "leased")).lower(),
                        1 if v.get("available", True) else 0,
                    )
                    for v in vehicles
                ],
            )
        conn.commit()
    except HTTPException:
        raise
    except Exception as exc:
        conn.rollback()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Database import failed: {exc}",
        )

    return {
        "uploaded": True,
        "message": "CSV dataset imported successfully.",
        "counts": {
            "depots": len(models.list_depots(conn)),
            "customers": len(models.list_customers(conn)),
            "vehicles": len(models.list_vehicles(conn)),
        },
    }
