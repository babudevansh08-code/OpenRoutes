"""Baseline (non-optimized) routing algorithm for honest before/after comparison."""

from __future__ import annotations

from typing import Any, Dict, List


def compute_baseline_routes(
    depots: List[Dict[str, Any]],
    customers: List[Dict[str, Any]],
    available_vehicles: List[Dict[str, Any]],
    distance_matrix_km: List[List[float]],
    depot_index_map: Dict[str, int],
    customer_node_offset: int,
) -> Dict[str, Any]:
    """Assign customers sequentially respecting vehicle capacity (no route optimization).

    Uses a simple first-fit / order-sequence baseline:
    - Customers are processed in their input/ID order.
    - Each customer is assigned to the first vehicle (by vehicle list order) that has
      enough remaining capacity, ignoring geographic proximity and depot closeness.
    - Each vehicle visits its assigned customers in input order and returns to its depot.
    """
    if not available_vehicles:
        return {
            "algorithm": "Sequential Capacity-Respecting Assignment",
            "feasible": False,
            "routes": [],
            "total_distance_km": 0.0,
            "total_cost": 0.0,
            "total_demand": sum(int(c["demand"]) for c in customers),
        }

    depot_by_id = {d["depot_id"]: d for d in depots}
    remaining = [int(v["capacity"]) for v in available_vehicles]
    assigned: List[List[int]] = [[] for _ in available_vehicles]
    unassigned: List[str] = []

    for c_idx, customer in enumerate(customers):
        demand = int(customer["demand"])
        placed = False
        for v_idx in range(len(available_vehicles)):
            if remaining[v_idx] >= demand:
                assigned[v_idx].append(c_idx)
                remaining[v_idx] -= demand
                placed = True
                break
        if not placed:
            unassigned.append(customer["customer_id"])

    if unassigned:
        return {
            "algorithm": "Sequential Capacity-Respecting Assignment",
            "feasible": False,
            "unassigned_customers": unassigned,
            "routes": [],
            "total_distance_km": 0.0,
            "total_cost": 0.0,
            "total_demand": sum(int(c["demand"]) for c in customers),
        }

    routes: List[Dict[str, Any]] = []
    total_distance = 0.0
    total_cost = 0.0

    for v_idx, vehicle in enumerate(available_vehicles):
        c_indices = assigned[v_idx]
        depot_id = vehicle["depot_id"]
        depot_node = depot_index_map[depot_id]
        depot = depot_by_id[depot_id]

        dist_km = 0.0
        demand_sum = 0
        seq_ids: List[str] = []

        if c_indices:
            prev_node = depot_node
            for c_idx in c_indices:
                curr_node = customer_node_offset + c_idx
                dist_km += distance_matrix_km[prev_node][curr_node]
                demand_sum += int(customers[c_idx]["demand"])
                seq_ids.append(customers[c_idx]["customer_id"])
                prev_node = curr_node
            dist_km += distance_matrix_km[prev_node][depot_node]

        dist_km = round(dist_km, 2)
        ownership_type = str(vehicle.get("ownership_type", "leased")).lower()
        unit_fixed = float(vehicle.get("fixed_cost", 0.0))
        variable_cost = round(dist_km * float(vehicle["cost_per_km"]), 2)
        applied_fixed = round(unit_fixed, 2) if c_indices else 0.0
        cost = round(variable_cost + applied_fixed, 2)
        cap = int(vehicle["capacity"])
        util_pct = round((demand_sum / cap) * 100.0, 2) if cap > 0 else 0.0

        total_distance += dist_km
        total_cost += cost
        routes.append(
            {
                "vehicle_id": vehicle["vehicle_id"],
                "ownership_type": ownership_type,
                "depot_id": depot_id,
                "depot_name": depot["name"],
                "customer_sequence": seq_ids,
                "distance_km": dist_km,
                "assigned_demand": demand_sum,
                "capacity": cap,
                "remaining_capacity": cap - demand_sum,
                "utilization_pct": util_pct,
                "cost_per_km": float(vehicle["cost_per_km"]),
                "fixed_cost": applied_fixed,
                "variable_cost": variable_cost,
                "estimated_cost": cost,
            }
        )

    return {
        "algorithm": "Sequential Capacity-Respecting Assignment",
        "feasible": True,
        "routes": routes,
        "total_distance_km": round(total_distance, 2),
        "total_cost": round(total_cost, 2),
        "total_demand": sum(int(c["demand"]) for c in customers),
    }
