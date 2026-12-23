"""Load realistic sample CSV datasets from the project's data/ directory."""

from __future__ import annotations

from pathlib import Path
from typing import Any, Dict, List, Tuple
import pandas as pd

DATA_DIR = Path(__file__).resolve().parents[2] / "data"


def load_csv_bytes(raw: bytes) -> pd.DataFrame:
    """Parse uploaded CSV bytes into a pandas DataFrame with stripped column names."""
    from io import BytesIO

    df = pd.read_csv(BytesIO(raw))
    df.columns = [str(col).strip().lower() for col in df.columns]
    return df


def parse_depots_df(df: pd.DataFrame) -> List[Dict[str, Any]]:
    required = {"depot_id", "name", "latitude", "longitude"}
    missing = required - set(df.columns)
    if missing:
        raise ValueError(f"Depots CSV is missing required columns: {', '.join(sorted(missing))}")
    records: List[Dict[str, Any]] = []
    for _, row in df.iterrows():
        records.append(
            {
                "depot_id": str(row["depot_id"]).strip(),
                "name": str(row["name"]).strip(),
                "latitude": float(row["latitude"]) if pd.notna(row["latitude"]) else None,
                "longitude": float(row["longitude"]) if pd.notna(row["longitude"]) else None,
            }
        )
    return records


def parse_customers_df(df: pd.DataFrame) -> List[Dict[str, Any]]:
    required = {"customer_id", "name", "latitude", "longitude", "demand"}
    missing = required - set(df.columns)
    if missing:
        raise ValueError(f"Customers CSV is missing required columns: {', '.join(sorted(missing))}")
    records: List[Dict[str, Any]] = []
    for _, row in df.iterrows():
        records.append(
            {
                "customer_id": str(row["customer_id"]).strip(),
                "name": str(row["name"]).strip(),
                "latitude": float(row["latitude"]) if pd.notna(row["latitude"]) else None,
                "longitude": float(row["longitude"]) if pd.notna(row["longitude"]) else None,
                "demand": int(round(float(row["demand"]))) if pd.notna(row["demand"]) else None,
            }
        )
    return records


def parse_vehicles_df(df: pd.DataFrame) -> List[Dict[str, Any]]:
    required = {"vehicle_id", "capacity", "depot_id", "cost_per_km"}
    missing = required - set(df.columns)
    if missing:
        raise ValueError(f"Vehicles CSV is missing required columns: {', '.join(sorted(missing))}")
    records: List[Dict[str, Any]] = []
    for _, row in df.iterrows():
        avail_raw = row["available"] if "available" in df.columns else True
        if pd.isna(avail_raw):
            avail = True
        elif isinstance(avail_raw, bool):
            avail = avail_raw
        else:
            avail = str(avail_raw).strip().lower() in {"true", "1", "yes", "y", "available"}
        fixed_raw = row["fixed_cost"] if "fixed_cost" in df.columns else 0.0
        fixed_cost = float(fixed_raw) if pd.notna(fixed_raw) else 0.0
        ownership_raw = row["ownership_type"] if "ownership_type" in df.columns else "leased"
        ownership_type = str(ownership_raw).strip().lower() if pd.notna(ownership_raw) else "leased"
        records.append(
            {
                "vehicle_id": str(row["vehicle_id"]).strip(),
                "capacity": int(round(float(row["capacity"]))) if pd.notna(row["capacity"]) else None,
                "depot_id": str(row["depot_id"]).strip(),
                "cost_per_km": float(row["cost_per_km"]) if pd.notna(row["cost_per_km"]) else None,
                "fixed_cost": fixed_cost,
                "ownership_type": ownership_type,
                "available": avail,
            }
        )
    return records


def load_demo_dataset() -> Tuple[List[Dict[str, Any]], List[Dict[str, Any]], List[Dict[str, Any]]]:
    """Read depots, customers, and vehicles from data/*.csv."""
    depots_df = pd.read_csv(DATA_DIR / "depots.csv")
    customers_df = pd.read_csv(DATA_DIR / "customers.csv")
    vehicles_df = pd.read_csv(DATA_DIR / "vehicles.csv")
    depots_df.columns = [c.strip().lower() for c in depots_df.columns]
    customers_df.columns = [c.strip().lower() for c in customers_df.columns]
    vehicles_df.columns = [c.strip().lower() for c in vehicles_df.columns]
    return parse_depots_df(depots_df), parse_customers_df(customers_df), parse_vehicles_df(vehicles_df)
