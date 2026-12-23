"""Data access helpers (repository layer) for SQLite tables."""

from __future__ import annotations

import json
import sqlite3
from typing import Any, Dict, List, Optional


def _row_to_dict(row: sqlite3.Row) -> Dict[str, Any]:
    return dict(row)


# ── Depots ────────────────────────────────────────────────────────────────────

def list_depots(conn: sqlite3.Connection) -> List[Dict[str, Any]]:
    rows = conn.execute(
        "SELECT depot_id, name, latitude, longitude FROM depots ORDER BY depot_id"
    ).fetchall()
    return [_row_to_dict(r) for r in rows]


def get_depot(conn: sqlite3.Connection, depot_id: str) -> Optional[Dict[str, Any]]:
    row = conn.execute(
        "SELECT depot_id, name, latitude, longitude FROM depots WHERE depot_id = ?",
        (depot_id,),
    ).fetchone()
    return _row_to_dict(row) if row else None


def create_depot(conn: sqlite3.Connection, data: Dict[str, Any]) -> Dict[str, Any]:
    conn.execute(
        "INSERT INTO depots (depot_id, name, latitude, longitude) VALUES (?, ?, ?, ?)",
        (data["depot_id"], data["name"], float(data["latitude"]), float(data["longitude"])),
    )
    conn.commit()
    return get_depot(conn, data["depot_id"])  # type: ignore[return-value]


def update_depot(conn: sqlite3.Connection, depot_id: str, data: Dict[str, Any]) -> Optional[Dict[str, Any]]:
    existing = get_depot(conn, depot_id)
    if not existing:
        return None
    updated = {**existing, **{k: v for k, v in data.items() if v is not None}}
    conn.execute(
        "UPDATE depots SET name = ?, latitude = ?, longitude = ? WHERE depot_id = ?",
        (updated["name"], float(updated["latitude"]), float(updated["longitude"]), depot_id),
    )
    conn.commit()
    return get_depot(conn, depot_id)


def delete_depot(conn: sqlite3.Connection, depot_id: str) -> bool:
    cur = conn.execute("DELETE FROM depots WHERE depot_id = ?", (depot_id,))
    conn.commit()
    return cur.rowcount > 0


# ── Customers ─────────────────────────────────────────────────────────────────

def list_customers(conn: sqlite3.Connection) -> List[Dict[str, Any]]:
    rows = conn.execute(
        "SELECT customer_id, name, latitude, longitude, demand FROM customers ORDER BY customer_id"
    ).fetchall()
    return [_row_to_dict(r) for r in rows]


def get_customer(conn: sqlite3.Connection, customer_id: str) -> Optional[Dict[str, Any]]:
    row = conn.execute(
        "SELECT customer_id, name, latitude, longitude, demand FROM customers WHERE customer_id = ?",
        (customer_id,),
    ).fetchone()
    return _row_to_dict(row) if row else None


def create_customer(conn: sqlite3.Connection, data: Dict[str, Any]) -> Dict[str, Any]:
    conn.execute(
        "INSERT INTO customers (customer_id, name, latitude, longitude, demand) VALUES (?, ?, ?, ?, ?)",
        (
            data["customer_id"],
            data["name"],
            float(data["latitude"]),
            float(data["longitude"]),
            int(data["demand"]),
        ),
    )
    conn.commit()
    return get_customer(conn, data["customer_id"])  # type: ignore[return-value]


def update_customer(conn: sqlite3.Connection, customer_id: str, data: Dict[str, Any]) -> Optional[Dict[str, Any]]:
    existing = get_customer(conn, customer_id)
    if not existing:
        return None
    updated = {**existing, **{k: v for k, v in data.items() if v is not None}}
    conn.execute(
        "UPDATE customers SET name = ?, latitude = ?, longitude = ?, demand = ? WHERE customer_id = ?",
        (
            updated["name"],
            float(updated["latitude"]),
            float(updated["longitude"]),
            int(updated["demand"]),
            customer_id,
        ),
    )
    conn.commit()
    return get_customer(conn, customer_id)


def delete_customer(conn: sqlite3.Connection, customer_id: str) -> bool:
    cur = conn.execute("DELETE FROM customers WHERE customer_id = ?", (customer_id,))
    conn.commit()
    return cur.rowcount > 0


# ── Vehicles ──────────────────────────────────────────────────────────────────

def _normalize_vehicle(row: sqlite3.Row) -> Dict[str, Any]:
    d = dict(row)
    d["available"] = bool(d["available"])
    d["fixed_cost"] = float(d.get("fixed_cost") or 0.0)
    d["ownership_type"] = str(d.get("ownership_type") or "leased").lower()
    return d


def list_vehicles(conn: sqlite3.Connection) -> List[Dict[str, Any]]:
    rows = conn.execute(
        "SELECT vehicle_id, capacity, depot_id, cost_per_km, fixed_cost, ownership_type, available "
        "FROM vehicles ORDER BY vehicle_id"
    ).fetchall()
    return [_normalize_vehicle(r) for r in rows]


def get_vehicle(conn: sqlite3.Connection, vehicle_id: str) -> Optional[Dict[str, Any]]:
    row = conn.execute(
        "SELECT vehicle_id, capacity, depot_id, cost_per_km, fixed_cost, ownership_type, available "
        "FROM vehicles WHERE vehicle_id = ?",
        (vehicle_id,),
    ).fetchone()
    return _normalize_vehicle(row) if row else None


def create_vehicle(conn: sqlite3.Connection, data: Dict[str, Any]) -> Dict[str, Any]:
    conn.execute(
        "INSERT INTO vehicles (vehicle_id, capacity, depot_id, cost_per_km, fixed_cost, ownership_type, available) "
        "VALUES (?, ?, ?, ?, ?, ?, ?)",
        (
            data["vehicle_id"],
            int(data["capacity"]),
            data["depot_id"],
            float(data["cost_per_km"]),
            float(data.get("fixed_cost", 0.0)),
            str(data.get("ownership_type", "leased")).lower(),
            1 if data.get("available", True) else 0,
        ),
    )
    conn.commit()
    return get_vehicle(conn, data["vehicle_id"])  # type: ignore[return-value]


def update_vehicle(conn: sqlite3.Connection, vehicle_id: str, data: Dict[str, Any]) -> Optional[Dict[str, Any]]:
    existing = get_vehicle(conn, vehicle_id)
    if not existing:
        return None
    updated = {**existing, **{k: v for k, v in data.items() if v is not None}}
    conn.execute(
        "UPDATE vehicles SET capacity = ?, depot_id = ?, cost_per_km = ?, fixed_cost = ?, ownership_type = ?, available = ? "
        "WHERE vehicle_id = ?",
        (
            int(updated["capacity"]),
            updated["depot_id"],
            float(updated["cost_per_km"]),
            float(updated.get("fixed_cost", 0.0)),
            str(updated.get("ownership_type", "leased")).lower(),
            1 if updated["available"] else 0,
            vehicle_id,
        ),
    )
    conn.commit()
    return get_vehicle(conn, vehicle_id)


def delete_vehicle(conn: sqlite3.Connection, vehicle_id: str) -> bool:
    cur = conn.execute("DELETE FROM vehicles WHERE vehicle_id = ?", (vehicle_id,))
    conn.commit()
    return cur.rowcount > 0


# ── Bulk replace / reset ──────────────────────────────────────────────────────

def replace_all_data(
    conn: sqlite3.Connection,
    depots: List[Dict[str, Any]],
    customers: List[Dict[str, Any]],
    vehicles: List[Dict[str, Any]],
) -> None:
    """Atomically replace depots, customers, and vehicles (and clear prior runs)."""
    try:
        conn.execute("DELETE FROM vehicles")
        conn.execute("DELETE FROM customers")
        conn.execute("DELETE FROM depots")
        conn.execute("DELETE FROM optimization_runs")
        conn.executemany(
            "INSERT INTO depots (depot_id, name, latitude, longitude) VALUES (?, ?, ?, ?)",
            [(d["depot_id"], d["name"], float(d["latitude"]), float(d["longitude"])) for d in depots],
        )
        conn.executemany(
            "INSERT INTO customers (customer_id, name, latitude, longitude, demand) VALUES (?, ?, ?, ?, ?)",
            [
                (c["customer_id"], c["name"], float(c["latitude"]), float(c["longitude"]), int(c["demand"]))
                for c in customers
            ],
        )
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
    except Exception:
        conn.rollback()
        raise


# ── Optimization runs ─────────────────────────────────────────────────────────

def save_optimization_run(conn: sqlite3.Connection, result: Dict[str, Any], label: str = "Optimization Run") -> int:
    comparison = result.get("comparison") or {}
    summary = result.get("summary") or {}
    cur = conn.execute(
        """
        INSERT INTO optimization_runs (
            label, status, message, distance_source, time_limit_seconds,
            optimized_distance_km, baseline_distance_km, distance_saved_km, distance_saved_pct,
            optimized_cost, baseline_cost, cost_saved, avg_utilization_pct, result_json
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            label,
            result.get("status", "UNKNOWN"),
            result.get("message", ""),
            result.get("distance_source", "unknown"),
            int(result.get("time_limit_seconds", 5)),
            comparison.get("optimized_distance_km"),
            comparison.get("baseline_distance_km"),
            comparison.get("distance_saved_km"),
            comparison.get("distance_saved_pct"),
            comparison.get("optimized_cost"),
            comparison.get("baseline_cost"),
            comparison.get("cost_saved"),
            summary.get("avg_utilization_pct"),
            json.dumps(result),
        ),
    )
    conn.commit()
    return int(cur.lastrowid)


def get_latest_optimization_run(conn: sqlite3.Connection) -> Optional[Dict[str, Any]]:
    row = conn.execute(
        "SELECT id, label, created_at, result_json FROM optimization_runs ORDER BY id DESC LIMIT 1"
    ).fetchone()
    if not row:
        return None
    payload = json.loads(row["result_json"])
    payload["run_id"] = row["id"]
    payload["label"] = row["label"]
    payload["created_at"] = row["created_at"]
    return payload


def list_optimization_runs(conn: sqlite3.Connection, limit: int = 15) -> List[Dict[str, Any]]:
    rows = conn.execute(
        """
        SELECT id, label, status, message, distance_source, time_limit_seconds,
               optimized_distance_km, baseline_distance_km, distance_saved_km, distance_saved_pct,
               optimized_cost, baseline_cost, cost_saved, avg_utilization_pct, created_at
        FROM optimization_runs
        ORDER BY id DESC
        LIMIT ?
        """,
        (limit,),
    ).fetchall()
    return [_row_to_dict(r) for r in rows]
