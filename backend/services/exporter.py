"""CSV export builders for optimized routes, vehicle assignments, and summary."""

from __future__ import annotations

import csv
import io
from typing import Any, Dict


def _to_csv_string(headers: list[str], rows: list[list[Any]]) -> str:
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(headers)
    writer.writerows(rows)
    return buf.getvalue()


def export_routes_csv(result: Dict[str, Any]) -> str:
    headers = [
        "vehicle_id",
        "ownership_type",
        "depot_id",
        "depot_name",
        "customer_sequence",
        "stop_count",
        "priority_category",
        "priority_score",
        "distance_km",
        "travel_time_minutes",
        "service_time_minutes",
        "total_delivery_time_minutes",
        "assigned_demand",
        "capacity",
        "remaining_capacity",
        "utilization_pct",
        "cost_per_km",
        "variable_cost",
        "fixed_cost",
        "estimated_cost",
    ]
    rows = []
    for r in result.get("routes") or []:
        seq = " -> ".join(
            [r["depot_id"]] + list(r["customer_sequence"]) + [r["depot_id"]]
        )
        rows.append(
            [
                r["vehicle_id"],
                r.get("ownership_type", "leased"),
                r["depot_id"],
                r["depot_name"],
                seq,
                r["stop_count"],
                r.get("priority_category", ""),
                r.get("priority_score", 0.0),
                r["distance_km"],
                r.get("travel_time_minutes", 0.0),
                r.get("service_time_minutes", 0.0),
                r.get("total_delivery_time_minutes", 0.0),
                r["assigned_demand"],
                r["capacity"],
                r["remaining_capacity"],
                r["utilization_pct"],
                r["cost_per_km"],
                r.get("variable_cost", r["estimated_cost"]),
                r.get("fixed_cost", 0.0),
                r["estimated_cost"],
            ]
        )
    return _to_csv_string(headers, rows)


def export_assignments_csv(result: Dict[str, Any]) -> str:
    headers = [
        "customer_id",
        "customer_name",
        "demand",
        "depot_id",
        "depot_name",
        "vehicle_id",
        "stop_order",
    ]
    rows = [
        [
            a["customer_id"],
            a["customer_name"],
            a["demand"],
            a["depot_id"],
            a["depot_name"],
            a["vehicle_id"],
            a["stop_order"],
        ]
        for a in (result.get("allocations") or [])
    ]
    return _to_csv_string(headers, rows)


def export_summary_csv(result: Dict[str, Any]) -> str:
    summary = result.get("summary") or {}
    comparison = result.get("comparison") or {}
    fleet = result.get("fleet_comparison") or {}
    leased = fleet.get("leased") or {}
    spot = fleet.get("spot") or {}
    headers = ["metric", "value"]
    rows = [
        ["status", result.get("status", "")],
        ["distance_source", result.get("distance_source", "")],
        ["solve_time_ms", result.get("solve_time_ms", "")],
        ["time_limit_seconds", result.get("time_limit_seconds", "")],
        ["total_depots", summary.get("total_depots", "")],
        ["total_customers", summary.get("total_customers", "")],
        ["total_vehicles", summary.get("total_vehicles", "")],
        ["available_vehicles", summary.get("available_vehicles", "")],
        ["active_vehicles", summary.get("active_vehicles", "")],
        ["leased_vehicles_used", summary.get("leased_vehicles_used", "")],
        ["spot_vehicles_used", summary.get("spot_vehicles_used", "")],
        ["total_demand", summary.get("total_demand", "")],
        ["total_capacity", summary.get("total_capacity", "")],
        ["avg_utilization_pct", summary.get("avg_utilization_pct", "")],
        ["baseline_distance_km", comparison.get("baseline_distance_km", "")],
        ["optimized_distance_km", comparison.get("optimized_distance_km", "")],
        ["distance_saved_km", comparison.get("distance_saved_km", "")],
        ["distance_saved_pct", comparison.get("distance_saved_pct", "")],
        ["baseline_cost", comparison.get("baseline_cost", "")],
        ["optimized_cost", comparison.get("optimized_cost", "")],
        ["cost_saved", comparison.get("cost_saved", "")],
        ["cost_saved_pct", comparison.get("cost_saved_pct", "")],
        ["leased_total_cost", leased.get("total_cost", "")],
        ["leased_distance_km", leased.get("total_distance_km", "")],
        ["leased_cost_share_pct", leased.get("cost_share_pct", "")],
        ["spot_total_cost", spot.get("total_cost", "")],
        ["spot_distance_km", spot.get("total_distance_km", "")],
        ["spot_cost_share_pct", spot.get("cost_share_pct", "")],
    ]
    return _to_csv_string(headers, rows)
