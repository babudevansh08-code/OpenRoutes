"""Analytics aggregation for dashboard KPIs, charts, and scenario comparisons."""

from __future__ import annotations

import sqlite3
from typing import Any, Dict

from backend import models
from backend.services.distance_matrix import haversine_km


def compute_nearest_depot_allocations(
    depots: list[Dict[str, Any]],
    customers: list[Dict[str, Any]],
    vehicles: list[Dict[str, Any]],
) -> tuple[list[Dict[str, Any]], list[Dict[str, Any]]]:
    """Dynamically allocate every customer to its nearest depot using Haversine distance
    and compute depot-wise demand vs. available fleet capacity.
    """
    customer_allocations: list[Dict[str, Any]] = []
    depot_buckets: Dict[str, Dict[str, Any]] = {}

    for d in depots:
        did = d["depot_id"]
        d_vehicles = [v for v in vehicles if v["depot_id"] == did]
        avail_v = [v for v in d_vehicles if v["available"]]
        leased_cap = sum(int(v["capacity"]) for v in avail_v if v.get("ownership_type", "leased") == "leased")
        spot_cap = sum(int(v["capacity"]) for v in avail_v if v.get("ownership_type", "leased") == "spot")
        total_cap = leased_cap + spot_cap
        depot_buckets[did] = {
            "depot_id": did,
            "depot_name": d["name"],
            "latitude": float(d["latitude"]),
            "longitude": float(d["longitude"]),
            "customer_count": 0,
            "total_demand": 0,
            "total_vehicles": len(d_vehicles),
            "available_vehicles": len(avail_v),
            "leased_capacity": leased_cap,
            "spot_capacity": spot_cap,
            "total_capacity": total_cap,
            "utilization_pct": 0.0,
            "remaining_capacity": total_cap,
            "shortage": 0,
            "required_additional_capacity": 0,
            "capacity_status": "No Vehicles" if len(avail_v) == 0 else "No Demand",
        }

    for c in customers:
        if not depots:
            customer_allocations.append(
                {
                    "customer_id": c["customer_id"],
                    "assigned_depot_id": None,
                    "assigned_depot_name": "Unassigned",
                    "distance_to_depot_km": None,
                    "distance_method": "none",
                }
            )
            continue
        clat, clon = float(c["latitude"]), float(c["longitude"])
        best_depot = None
        best_dist = float("inf")
        for d in depots:
            dist = haversine_km(clat, clon, float(d["latitude"]), float(d["longitude"]))
            if dist < best_dist:
                best_dist = dist
                best_depot = d
        assert best_depot is not None
        did = best_depot["depot_id"]
        bucket = depot_buckets[did]
        bucket["customer_count"] += 1
        bucket["total_demand"] += int(c["demand"])
        customer_allocations.append(
            {
                "customer_id": c["customer_id"],
                "assigned_depot_id": did,
                "assigned_depot_name": best_depot["name"],
                "distance_to_depot_km": round(best_dist, 2),
                "distance_method": "haversine",
            }
        )

    depot_capacity_summary: list[Dict[str, Any]] = []
    for d in depots:
        b = depot_buckets[d["depot_id"]]
        demand = b["total_demand"]
        cap = b["total_capacity"]
        if cap > 0:
            b["utilization_pct"] = round((demand / cap) * 100.0, 1)
            b["remaining_capacity"] = max(0, cap - demand)
            b["shortage"] = max(0, demand - cap)
            b["required_additional_capacity"] = b["shortage"]
            if demand == 0:
                b["capacity_status"] = "No Demand"
            elif demand > cap:
                b["capacity_status"] = "Insufficient Capacity"
            else:
                b["capacity_status"] = "Sufficient"
        else:
            b["utilization_pct"] = 0.0
            b["remaining_capacity"] = 0
            b["shortage"] = demand
            b["required_additional_capacity"] = demand
            b["capacity_status"] = "No Vehicles" if demand == 0 else "Insufficient Capacity"
        depot_capacity_summary.append(b)

    return customer_allocations, depot_capacity_summary


def build_analytics(conn: sqlite3.Connection) -> Dict[str, Any]:
    """Compute live analytics snapshot from database state and latest optimization run."""
    depots = models.list_depots(conn)
    customers = models.list_customers(conn)
    vehicles = models.list_vehicles(conn)
    available_vehicles = [v for v in vehicles if v["available"]]
    latest = models.get_latest_optimization_run(conn)
    history = models.list_optimization_runs(conn, limit=15)

    total_demand = sum(int(c["demand"]) for c in customers)
    total_capacity = sum(int(v["capacity"]) for v in available_vehicles)
    customer_allocations, depot_capacity_summary = compute_nearest_depot_allocations(
        depots, customers, vehicles
    )

    leased_vehicles = [v for v in available_vehicles if v.get("ownership_type", "leased") == "leased"]
    spot_vehicles = [v for v in available_vehicles if v.get("ownership_type", "leased") == "spot"]

    overview = {
        "total_depots": len(depots),
        "total_customers": len(customers),
        "total_vehicles": len(vehicles),
        "available_vehicles": len(available_vehicles),
        "leased_vehicles_available": len(leased_vehicles),
        "spot_vehicles_available": len(spot_vehicles),
        "leased_capacity": sum(int(v["capacity"]) for v in leased_vehicles),
        "spot_capacity": sum(int(v["capacity"]) for v in spot_vehicles),
        "total_demand": total_demand,
        "total_capacity": total_capacity,
        "optimized_distance_km": None,
        "baseline_distance_km": None,
        "distance_saved_km": None,
        "distance_saved_pct": None,
        "optimized_cost": None,
        "baseline_cost": None,
        "cost_saved": None,
        "cost_saved_pct": None,
        "avg_utilization_pct": None,
        "fleet_utilization_pct": round((total_demand / total_capacity) * 100.0, 2)
        if total_capacity > 0
        else 0.0,
        "active_vehicles": 0,
        "route_count": 0,
        "total_delivery_time_minutes": None,
        "total_delivery_time_label": None,
        "max_route_delivery_time_label": None,
        "status": "NOT_RUN",
        "distance_source": "none",
    }

    vehicle_utilization = []
    depot_breakdown = []
    comparison = None
    fleet_comparison = None

    if latest:
        summary = latest.get("summary") or {}
        comparison = latest.get("comparison")
        fleet_comparison = latest.get("fleet_comparison")
        overview["status"] = latest.get("status", "UNKNOWN")
        overview["distance_source"] = latest.get("distance_source", "none")
        overview["optimized_distance_km"] = summary.get("optimized_distance_km")
        overview["optimized_cost"] = summary.get("optimized_cost")
        overview["avg_utilization_pct"] = summary.get("avg_utilization_pct")
        overview["active_vehicles"] = summary.get("active_vehicles", 0)
        overview["route_count"] = summary.get("active_vehicles", 0)
        overview["total_delivery_time_minutes"] = summary.get("total_delivery_time_minutes")
        overview["total_delivery_time_label"] = summary.get("total_delivery_time_label")
        overview["max_route_delivery_time_label"] = summary.get("max_route_delivery_time_label")
        if comparison:
            overview["baseline_distance_km"] = comparison.get("baseline_distance_km")
            overview["distance_saved_km"] = comparison.get("distance_saved_km")
            overview["distance_saved_pct"] = comparison.get("distance_saved_pct")
            overview["baseline_cost"] = comparison.get("baseline_cost")
            overview["cost_saved"] = comparison.get("cost_saved")
            overview["cost_saved_pct"] = comparison.get("cost_saved_pct")

        for route in latest.get("routes") or []:
            vehicle_utilization.append(
                {
                    "vehicle_id": route["vehicle_id"],
                    "ownership_type": route.get("ownership_type", "leased"),
                    "depot_id": route["depot_id"],
                    "color": route.get("color", "#0f766e"),
                    "capacity": route["capacity"],
                    "assigned_demand": route["assigned_demand"],
                    "remaining_capacity": route["remaining_capacity"],
                    "utilization_pct": route["utilization_pct"],
                    "distance_km": route["distance_km"],
                    "variable_cost": route.get("variable_cost", route["estimated_cost"]),
                    "fixed_cost": route.get("fixed_cost", 0.0),
                    "estimated_cost": route["estimated_cost"],
                    "stop_count": route["stop_count"],
                }
            )
        depot_breakdown = latest.get("depot_summary") or []

    return {
        "overview": overview,
        "comparison": comparison,
        "fleet_comparison": fleet_comparison,
        "vehicle_utilization": vehicle_utilization,
        "depot_breakdown": depot_breakdown,
        "depot_capacity_summary": depot_capacity_summary,
        "customer_allocations": customer_allocations,
        "history": history,
    }
