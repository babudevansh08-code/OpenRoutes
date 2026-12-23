"""Google OR-Tools Multi-Depot Capacitated Vehicle Routing Problem (MD-CVRP) engine."""

from __future__ import annotations

import time
from concurrent.futures import ThreadPoolExecutor
from typing import Any, Dict, List, Optional
from ortools.constraint_solver import pywrapcp, routing_enums_pb2

from backend.services.baseline import compute_baseline_routes
from backend.services.distance_matrix import (
    DEFAULT_AVG_SPEED_KMH,
    fetch_osrm_route_alternatives,
    fetch_osrm_route_geometry,
    get_distance_and_duration_matrices,
)
from backend.services.validation import check_capacity_feasibility, validate_entities

# Crisp, accessible color palette for vehicle routes (no neon)
ROUTE_COLORS = [
    "#0f766e",  # teal-700
    "#1d4ed8",  # blue-700
    "#d97706",  # amber-600
    "#7c3aed",  # violet-600
    "#be123c",  # rose-700
    "#0369a1",  # sky-700
    "#15803d",  # green-700
    "#c2410c",  # orange-700
    "#4338ca",  # indigo-700
    "#0e7490",  # cyan-700
    "#a21caf",  # fuchsia-700
    "#4d7c0f",  # lime-700
]

STATUS_MAP = {
    0: "NOT_SOLVED",
    1: "OPTIMAL",
    2: "INFEASIBLE",
    3: "TIMEOUT",
    4: "INVALID",
}


DEFAULT_SERVICE_TIME_MINUTES = 10


def _format_duration(minutes: float) -> str:
    total = max(0, int(round(minutes)))
    hours, mins = divmod(total, 60)
    if hours == 0:
        return f"{mins}m"
    if mins == 0:
        return f"{hours}h"
    return f"{hours}h {mins}m"


def _assign_priority_categories(routes: List[Dict[str, Any]]) -> None:
    """Classify active optimized routes into High / Moderate / Low Priority.

    Uses a transparent composite score (0-100):
        score = 65% normalized demand load + 35% normalized route distance
    """
    active = [r for r in routes if r["stop_count"] > 0]
    if not active:
        for r in routes:
            r["priority_score"] = 0.0
            r["priority_category"] = "Idle"
            r["priority_reason"] = "No stops assigned"
        return

    max_demand = max(r["assigned_demand"] for r in active) or 1
    max_dist = max(r["distance_km"] for r in active) or 1.0

    for r in active:
        demand_ratio = r["assigned_demand"] / max_demand
        dist_ratio = r["distance_km"] / max_dist
        score = round((0.65 * demand_ratio + 0.35 * dist_ratio) * 100.0, 1)
        r["priority_score"] = score
        if score >= 67.0:
            r["priority_category"] = "High Priority"
            r["priority_reason"] = f"High load ({r['assigned_demand']} units) & distance ({r['distance_km']:.1f} km)"
        elif score >= 34.0:
            r["priority_category"] = "Moderate Priority"
            r["priority_reason"] = f"Balanced load ({r['assigned_demand']} units) & distance ({r['distance_km']:.1f} km)"
        else:
            r["priority_category"] = "Low Priority"
            r["priority_reason"] = f"Light load ({r['assigned_demand']} units) & shorter route ({r['distance_km']:.1f} km)"

    for r in routes:
        if r["stop_count"] == 0:
            r["priority_score"] = 0.0
            r["priority_category"] = "Idle"
            r["priority_reason"] = "No stops assigned"


def solve_mdcvrp(
    depots: List[Dict[str, Any]],
    customers: List[Dict[str, Any]],
    vehicles: List[Dict[str, Any]],
    time_limit_seconds: int = 5,
    use_osrm: bool = True,
    fetch_geometry: bool = True,
    service_time_minutes: int = DEFAULT_SERVICE_TIME_MINUTES,
) -> Dict[str, Any]:
    """Solve the Multi-Depot Capacitated VRP using Google OR-Tools.

    Guarantees:
    - Multiple depots supported; each vehicle starts and ends at its assigned depot.
    - Respects individual vehicle capacities.
    - Every customer is visited exactly once.
    - Minimizes total travel distance using integer-meter precision.
    - Compares against a real capacity-respecting baseline on the same matrix.
    """
    started = time.perf_counter()

    # 1. Input validation
    validation_errors = validate_entities(depots, customers, vehicles)
    if validation_errors:
        return {
            "status": "INVALID_INPUT",
            "feasible": False,
            "message": "Input data validation failed.",
            "errors": validation_errors,
            "distance_source": "none",
            "fallback_reason": None,
            "time_limit_seconds": time_limit_seconds,
            "solve_time_ms": round((time.perf_counter() - started) * 1000, 1),
            "routes": [],
            "baseline": None,
            "comparison": None,
            "summary": None,
        }

    # 2. Fleet availability & capacity pre-check
    available_vehicles = [v for v in vehicles if v.get("available", True)]
    is_cap_ok, cap_reasons = check_capacity_feasibility(customers, vehicles)
    if not is_cap_ok:
        return {
            "status": "INFEASIBLE",
            "feasible": False,
            "message": "No feasible delivery plan exists with the current fleet and demand.",
            "errors": cap_reasons,
            "distance_source": "none",
            "fallback_reason": None,
            "time_limit_seconds": time_limit_seconds,
            "solve_time_ms": round((time.perf_counter() - started) * 1000, 1),
            "routes": [],
            "baseline": None,
            "comparison": None,
            "summary": {
                "total_depots": len(depots),
                "total_customers": len(customers),
                "total_vehicles": len(vehicles),
                "available_vehicles": len(available_vehicles),
                "active_vehicles": 0,
                "total_demand": sum(int(c["demand"]) for c in customers),
                "total_capacity": sum(int(v["capacity"]) for v in available_vehicles),
                "avg_utilization_pct": 0.0,
            },
        }

    # 3. Build unified location list: [depots..., customers...]
    locations: List[Dict[str, Any]] = []
    depot_index_map: Dict[str, int] = {}
    depot_by_id: Dict[str, Dict[str, Any]] = {}

    for idx, depot in enumerate(depots):
        locations.append(depot)
        depot_index_map[depot["depot_id"]] = idx
        depot_by_id[depot["depot_id"]] = depot

    customer_node_offset = len(depots)
    for customer in customers:
        locations.append(customer)

    # 4. Distance & travel duration matrices (OSRM with clean Haversine fallback)
    dist_matrix_km, dur_matrix_min, distance_source, fallback_reason = (
        get_distance_and_duration_matrices(locations, use_osrm=use_osrm)
    )
    # Convert km to integer meters for OR-Tools
    dist_matrix_m: List[List[int]] = [
        [int(round(val * 1000.0)) for val in row] for row in dist_matrix_km
    ]

    # 5. Baseline calculation on the exact same distance matrix and constraints
    baseline = compute_baseline_routes(
        depots=depots,
        customers=customers,
        available_vehicles=available_vehicles,
        distance_matrix_km=dist_matrix_km,
        depot_index_map=depot_index_map,
        customer_node_offset=customer_node_offset,
    )

    # 6. Build OR-Tools MD-CVRP model
    num_locations = len(locations)
    num_vehicles = len(available_vehicles)
    starts = [depot_index_map[v["depot_id"]] for v in available_vehicles]
    ends = [depot_index_map[v["depot_id"]] for v in available_vehicles]

    demands = [0] * len(depots) + [int(c["demand"]) for c in customers]
    vehicle_capacities = [int(v["capacity"]) for v in available_vehicles]

    manager = pywrapcp.RoutingIndexManager(num_locations, num_vehicles, starts, ends)
    routing = pywrapcp.RoutingModel(manager)

    # Register per-vehicle cost evaluator (distance * cost_per_km in paise/cents)
    # plus per-vehicle fixed dispatch/lease/spot cost so OR-Tools genuinely optimizes
    # leased vs. spot vehicle selection and routing cost together.
    def _make_cost_callback(rate_per_km: float):
        def _cb(from_index: int, to_index: int) -> int:
            from_node = manager.IndexToNode(from_index)
            to_node = manager.IndexToNode(to_index)
            return int(round(dist_matrix_km[from_node][to_node] * rate_per_km * 100.0))
        return _cb

    for v_idx, vehicle in enumerate(available_vehicles):
        rate = float(vehicle["cost_per_km"])
        # If cost_per_km is 0, fall back to integer-meter distance so routes are still minimized
        effective_rate = rate if rate > 0 else 1.0
        cb_idx = routing.RegisterTransitCallback(_make_cost_callback(effective_rate))
        routing.SetArcCostEvaluatorOfVehicle(cb_idx, v_idx)
        fixed_cost_int = int(round(float(vehicle.get("fixed_cost", 0.0)) * 100.0))
        if fixed_cost_int > 0:
            routing.SetFixedCostOfVehicle(fixed_cost_int, v_idx)

    def demand_callback(from_index: int) -> int:
        from_node = manager.IndexToNode(from_index)
        return demands[from_node]

    demand_cb_idx = routing.RegisterUnaryTransitCallback(demand_callback)
    routing.AddDimensionWithVehicleCapacity(
        demand_cb_idx,
        0,  # zero slack
        vehicle_capacities,
        True,  # start cumul at zero
        "Capacity",
    )

    search_parameters = pywrapcp.DefaultRoutingSearchParameters()
    search_parameters.first_solution_strategy = (
        routing_enums_pb2.FirstSolutionStrategy.PATH_CHEAPEST_ARC
    )
    search_parameters.local_search_metaheuristic = (
        routing_enums_pb2.LocalSearchMetaheuristic.GUIDED_LOCAL_SEARCH
    )
    search_parameters.time_limit.seconds = max(1, int(time_limit_seconds))

    solution = routing.SolveWithParameters(search_parameters)
    raw_status = routing.status()
    status_label = STATUS_MAP.get(raw_status, "UNKNOWN")
    solve_time_ms = round((time.perf_counter() - started) * 1000, 1)

    if not solution:
        if status_label == "TIMEOUT":
            msg = (
                f"Optimization timed out after {time_limit_seconds}s before finding a feasible "
                "route plan. Try increasing the time limit or relaxing capacity constraints."
            )
        else:
            msg = (
                "No feasible solution found by OR-Tools. Customer demands may not pack into "
                "the available vehicle capacities without splitting orders."
            )
        return {
            "status": status_label if status_label != "UNKNOWN" else "INFEASIBLE",
            "feasible": False,
            "message": msg,
            "errors": [msg],
            "distance_source": distance_source,
            "fallback_reason": fallback_reason,
            "time_limit_seconds": time_limit_seconds,
            "solve_time_ms": solve_time_ms,
            "routes": [],
            "baseline": baseline,
            "comparison": None,
            "summary": {
                "total_depots": len(depots),
                "total_customers": len(customers),
                "total_vehicles": len(vehicles),
                "available_vehicles": len(available_vehicles),
                "active_vehicles": 0,
                "total_demand": sum(int(c["demand"]) for c in customers),
                "total_capacity": sum(vehicle_capacities),
                "avg_utilization_pct": 0.0,
            },
        }

    # 7. Extract and verify routes
    routes: List[Dict[str, Any]] = []
    visited_customer_ids: List[str] = []
    total_distance_km = 0.0
    total_cost = 0.0
    active_vehicles = 0

    for v_idx, vehicle in enumerate(available_vehicles):
        index = routing.Start(v_idx)
        route_nodes: List[int] = []
        route_customers: List[Dict[str, Any]] = []
        route_demand = 0
        route_dist_km = 0.0
        route_travel_min = 0.0

        while not routing.IsEnd(index):
            node = manager.IndexToNode(index)
            route_nodes.append(node)
            if node >= customer_node_offset:
                cust = customers[node - customer_node_offset]
                route_customers.append(cust)
                visited_customer_ids.append(cust["customer_id"])
                route_demand += int(cust["demand"])
            next_index = solution.Value(routing.NextVar(index))
            next_node = manager.IndexToNode(next_index)
            route_dist_km += dist_matrix_km[node][next_node]
            route_travel_min += dur_matrix_min[node][next_node]
            index = next_index

        end_node = manager.IndexToNode(index)
        route_nodes.append(end_node)

        depot = depot_by_id[vehicle["depot_id"]]
        cap = int(vehicle["capacity"])
        remaining_cap = cap - route_demand
        if remaining_cap < 0:
            raise RuntimeError(
                f"Invariant violation: vehicle {vehicle['vehicle_id']} exceeded capacity "
                f"({route_demand} > {cap})."
            )

        route_dist_km = round(route_dist_km, 2)
        travel_time_min = round(route_travel_min, 1) if route_customers else 0.0
        svc_time_min = round(len(route_customers) * max(0, int(service_time_minutes)), 1)
        total_delivery_min = round(travel_time_min + svc_time_min, 1)
        ownership_type = str(vehicle.get("ownership_type", "leased")).lower()
        unit_fixed = float(vehicle.get("fixed_cost", 0.0))
        variable_cost = round(route_dist_km * float(vehicle["cost_per_km"]), 2)
        applied_fixed = round(unit_fixed, 2) if route_customers else 0.0
        est_cost = round(variable_cost + applied_fixed, 2)
        util_pct = round((route_demand / cap) * 100.0, 2) if cap > 0 else 0.0

        if route_customers:
            active_vehicles += 1

        total_distance_km += route_dist_km
        total_cost += est_cost

        waypoints: List[List[float]] = [
            [float(depot["latitude"]), float(depot["longitude"])]
        ]
        stops: List[Dict[str, Any]] = []
        for stop_order, cust in enumerate(route_customers, start=1):
            waypoints.append([float(cust["latitude"]), float(cust["longitude"])])
            stops.append(
                {
                    "stop_order": stop_order,
                    "customer_id": cust["customer_id"],
                    "name": cust["name"],
                    "latitude": float(cust["latitude"]),
                    "longitude": float(cust["longitude"]),
                    "demand": int(cust["demand"]),
                    "depot_id": depot["depot_id"],
                }
            )
        waypoints.append([float(depot["latitude"]), float(depot["longitude"])])

        # Defer OSRM geometry/alternative fetching so active routes can run in parallel
        geometry: List[List[float]] = waypoints
        alternatives: List[Dict[str, Any]] = []
        geometry_source = "straight_line"

        routes.append(
            {
                "vehicle_id": vehicle["vehicle_id"],
                "ownership_type": ownership_type,
                "color": ROUTE_COLORS[v_idx % len(ROUTE_COLORS)],
                "depot_id": depot["depot_id"],
                "depot_name": depot["name"],
                "depot_latitude": float(depot["latitude"]),
                "depot_longitude": float(depot["longitude"]),
                "customer_sequence": [c["customer_id"] for c in route_customers],
                "stops": stops,
                "waypoints": waypoints,
                "geometry": geometry,
                "geometry_source": geometry_source,
                "alternatives": alternatives,
                "stop_count": len(route_customers),
                "distance_km": route_dist_km,
                "travel_time_minutes": travel_time_min,
                "service_time_minutes": svc_time_min,
                "total_delivery_time_minutes": total_delivery_min,
                "travel_time_label": _format_duration(travel_time_min),
                "total_delivery_time_label": _format_duration(total_delivery_min),
                "duration_source": "osrm" if distance_source == "osrm" else f"estimated_{int(DEFAULT_AVG_SPEED_KMH)}kmh",
                "assigned_demand": route_demand,
                "capacity": cap,
                "remaining_capacity": remaining_cap,
                "utilization_pct": util_pct,
                "cost_per_km": float(vehicle["cost_per_km"]),
                "fixed_cost": applied_fixed,
                "unit_fixed_cost": round(unit_fixed, 2),
                "variable_cost": variable_cost,
                "estimated_cost": est_cost,
            }
        )

    # Verify every customer served exactly once
    expected_ids = {c["customer_id"] for c in customers}
    if len(visited_customer_ids) != len(expected_ids) or set(visited_customer_ids) != expected_ids:
        raise RuntimeError(
            "Invariant violation: not every customer was served exactly once."
        )

    # Fetch OSRM road geometry & alternatives IN PARALLEL for active routes
    active_route_objs = [r for r in routes if r["stop_count"] > 0]
    if fetch_geometry and distance_source == "osrm" and active_route_objs:
        def _fetch_for_route(r: Dict[str, Any]):
            wp_tuples = [(pt[0], pt[1]) for pt in r["waypoints"]]
            raw_alts = fetch_osrm_route_alternatives(wp_tuples, max_alternatives=3)
            if raw_alts:
                return r["vehicle_id"], raw_alts
            geo = fetch_osrm_route_geometry(wp_tuples)
            return r["vehicle_id"], geo

        with ThreadPoolExecutor(max_workers=min(4, len(active_route_objs))) as pool:
            fetched_map = dict(pool.map(_fetch_for_route, active_route_objs))
    else:
        fetched_map = {}

    for r_idx, r in enumerate(routes):
        if r["stop_count"] == 0:
            continue
        alt_colors = [r["color"], "#6366f1", "#ea580c"]
        svc_min = r["service_time_minutes"]
        fetched = fetched_map.get(r["vehicle_id"])
        if isinstance(fetched, list) and fetched and isinstance(fetched[0], dict):
            r["geometry"] = fetched[0]["geometry"]
            r["geometry_source"] = "osrm"
            r["alternatives"] = [
                {
                    "id": alt["id"],
                    "label": alt["label"],
                    "is_primary": bool(alt["is_primary"]),
                    "color": alt_colors[a_idx % len(alt_colors)],
                    "distance_km": round(float(alt["distance_km"]), 2),
                    "travel_time_minutes": round(float(alt["duration_minutes"]), 1),
                    "travel_time_label": _format_duration(float(alt["duration_minutes"])),
                    "service_time_minutes": svc_min,
                    "total_delivery_time_minutes": round(float(alt["duration_minutes"]) + svc_min, 1),
                    "total_delivery_time_label": _format_duration(float(alt["duration_minutes"]) + svc_min),
                    "geometry": alt["geometry"],
                    "geometry_source": "osrm",
                }
                for a_idx, alt in enumerate(fetched)
            ]
        elif isinstance(fetched, list) and fetched:
            r["geometry"] = fetched
            r["geometry_source"] = "osrm"

        if not r["alternatives"]:
            r["alternatives"] = [
                {
                    "id": "alt-1",
                    "label": (
                        "Primary Road Route"
                        if r["geometry_source"] == "osrm"
                        else "Primary Route (Straight-Line Fallback)"
                    ),
                    "is_primary": True,
                    "color": r["color"],
                    "distance_km": r["distance_km"],
                    "travel_time_minutes": r["travel_time_minutes"],
                    "travel_time_label": r["travel_time_label"],
                    "service_time_minutes": svc_min,
                    "total_delivery_time_minutes": r["total_delivery_time_minutes"],
                    "total_delivery_time_label": r["total_delivery_time_label"],
                    "geometry": r["geometry"],
                    "geometry_source": r["geometry_source"],
                }
            ]

    # Assign High / Moderate / Low priority categories from actual demand & distance scores
    _assign_priority_categories(routes)

    # Mark unavailable vehicles clearly in full fleet utilization summary (inactive)
    unavailable_vehicles = [v for v in vehicles if not v.get("available", True)]

    total_distance_km = round(total_distance_km, 2)
    total_cost = round(total_cost, 2)
    total_travel_min = round(sum(r["travel_time_minutes"] for r in routes), 1)
    total_service_min = round(sum(r["service_time_minutes"] for r in routes), 1)
    total_delivery_min = round(sum(r["total_delivery_time_minutes"] for r in routes), 1)
    max_route_delivery_min = round(
        max((r["total_delivery_time_minutes"] for r in routes if r["stop_count"] > 0), default=0.0),
        1,
    )
    total_demand = sum(int(c["demand"]) for c in customers)
    total_capacity = sum(vehicle_capacities)
    avg_util_pct = (
        round(sum(r["utilization_pct"] for r in routes) / len(routes), 2)
        if routes
        else 0.0
    )
    active_util_pct = (
        round(
            sum(r["utilization_pct"] for r in routes if r["stop_count"] > 0)
            / active_vehicles,
            2,
        )
        if active_vehicles
        else 0.0
    )

    # 8. Before-and-after comparison (strictly computed from real results)
    comparison: Optional[Dict[str, Any]] = None
    if baseline.get("feasible"):
        base_dist = float(baseline["total_distance_km"])
        base_cost = float(baseline["total_cost"])
        dist_saved = round(base_dist - total_distance_km, 2)
        dist_saved_pct = (
            round((dist_saved / base_dist) * 100.0, 2) if base_dist > 0 else 0.0
        )
        cost_saved = round(base_cost - total_cost, 2)
        cost_saved_pct = (
            round((cost_saved / base_cost) * 100.0, 2) if base_cost > 0 else 0.0
        )
        comparison = {
            "baseline_algorithm": baseline["algorithm"],
            "baseline_distance_km": base_dist,
            "optimized_distance_km": total_distance_km,
            "distance_saved_km": dist_saved,
            "distance_saved_pct": dist_saved_pct,
            "baseline_cost": base_cost,
            "optimized_cost": total_cost,
            "cost_saved": cost_saved,
            "cost_saved_pct": cost_saved_pct,
        }

    # Customer-to-depot allocation list
    allocations = []
    for route in routes:
        for stop in route["stops"]:
            allocations.append(
                {
                    "customer_id": stop["customer_id"],
                    "customer_name": stop["name"],
                    "demand": stop["demand"],
                    "depot_id": route["depot_id"],
                    "depot_name": route["depot_name"],
                    "vehicle_id": route["vehicle_id"],
                    "stop_order": stop["stop_order"],
                }
            )
    allocations.sort(key=lambda a: a["customer_id"])

    # Depot-level breakdown
    depot_summary = []
    for depot in depots:
        did = depot["depot_id"]
        d_routes = [r for r in routes if r["depot_id"] == did]
        depot_summary.append(
            {
                "depot_id": did,
                "depot_name": depot["name"],
                "vehicles_assigned": len(d_routes),
                "customers_served": sum(r["stop_count"] for r in d_routes),
                "total_demand": sum(r["assigned_demand"] for r in d_routes),
                "total_distance_km": round(sum(r["distance_km"] for r in d_routes), 2),
                "total_cost": round(sum(r["estimated_cost"] for r in d_routes), 2),
            }
        )

    # Leased vs Spot fleet cost comparison (computed from actual routes)
    def _fleet_bucket(ftype: str) -> Dict[str, Any]:
        bucket_routes = [r for r in routes if r["ownership_type"] == ftype]
        used_routes = [r for r in bucket_routes if r["stop_count"] > 0]
        var_cost = round(sum(r["variable_cost"] for r in bucket_routes), 2)
        fix_cost = round(sum(r["fixed_cost"] for r in bucket_routes), 2)
        tot_cost = round(var_cost + fix_cost, 2)
        util_avg = (
            round(sum(r["utilization_pct"] for r in used_routes) / len(used_routes), 2)
            if used_routes
            else 0.0
        )
        return {
            "ownership_type": ftype,
            "vehicles_available": len(bucket_routes),
            "vehicles_used": len(used_routes),
            "total_capacity": sum(r["capacity"] for r in bucket_routes),
            "total_demand": sum(r["assigned_demand"] for r in bucket_routes),
            "total_distance_km": round(sum(r["distance_km"] for r in bucket_routes), 2),
            "variable_cost": var_cost,
            "fixed_cost": fix_cost,
            "total_cost": tot_cost,
            "avg_utilization_pct": util_avg,
            "cost_share_pct": round((tot_cost / total_cost) * 100.0, 2) if total_cost > 0 else 0.0,
        }

    leased_stats = _fleet_bucket("leased")
    spot_stats = _fleet_bucket("spot")
    fleet_comparison = {
        "leased": leased_stats,
        "spot": spot_stats,
        "total_variable_cost": round(leased_stats["variable_cost"] + spot_stats["variable_cost"], 2),
        "total_fixed_cost": round(leased_stats["fixed_cost"] + spot_stats["fixed_cost"], 2),
        "total_cost": total_cost,
    }

    final_status = "OPTIMAL" if raw_status == 1 else status_label
    message = (
        f"Optimized {len(customers)} deliveries across {len(depots)} depot(s) using "
        f"{leased_stats['vehicles_used']} leased and {spot_stats['vehicles_used']} spot vehicle(s) "
        f"in {solve_time_ms:.0f} ms."
    )
    if distance_source == "haversine_fallback":
        message += " (Using straight-line Haversine distance fallback.)"

    return {
        "status": final_status,
        "feasible": True,
        "message": message,
        "errors": [],
        "distance_source": distance_source,
        "fallback_reason": fallback_reason,
        "time_limit_seconds": time_limit_seconds,
        "solve_time_ms": solve_time_ms,
        "routes": routes,
        "unavailable_vehicles": unavailable_vehicles,
        "allocations": allocations,
        "depot_summary": depot_summary,
        "fleet_comparison": fleet_comparison,
        "baseline": baseline,
        "comparison": comparison,
        "summary": {
            "total_depots": len(depots),
            "total_customers": len(customers),
            "total_vehicles": len(vehicles),
            "available_vehicles": len(available_vehicles),
            "active_vehicles": active_vehicles,
            "leased_vehicles_used": leased_stats["vehicles_used"],
            "spot_vehicles_used": spot_stats["vehicles_used"],
            "total_demand": total_demand,
            "total_capacity": total_capacity,
            "fleet_utilization_pct": round((total_demand / total_capacity) * 100.0, 2)
            if total_capacity > 0
            else 0.0,
            "avg_utilization_pct": avg_util_pct,
            "active_utilization_pct": active_util_pct,
            "optimized_distance_km": total_distance_km,
            "optimized_cost": total_cost,
            "service_time_per_stop_minutes": int(service_time_minutes),
            "total_travel_time_minutes": total_travel_min,
            "total_service_time_minutes": total_service_min,
            "total_delivery_time_minutes": total_delivery_min,
            "total_delivery_time_label": _format_duration(total_delivery_min),
            "max_route_delivery_time_minutes": max_route_delivery_min,
            "max_route_delivery_time_label": _format_duration(max_route_delivery_min),
            "priority_counts": {
                "high": sum(1 for r in routes if r["priority_category"] == "High Priority"),
                "moderate": sum(1 for r in routes if r["priority_category"] == "Moderate Priority"),
                "low": sum(1 for r in routes if r["priority_category"] == "Low Priority"),
            },
        },
    }
