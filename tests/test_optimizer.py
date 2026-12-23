"""Unit tests for the OR-Tools MD-CVRP optimizer, validation, and OSRM fallback."""

from __future__ import annotations

from unittest.mock import patch

from backend.services.demo_data import load_demo_dataset
from backend.services.optimizer import solve_mdcvrp


def test_multi_depot_all_customers_served_once_and_capacity_respected():
    depots, customers, vehicles = load_demo_dataset()
    result = solve_mdcvrp(
        depots=depots,
        customers=customers,
        vehicles=vehicles,
        time_limit_seconds=3,
        use_osrm=False,
        fetch_geometry=False,
    )

    assert result["feasible"] is True
    assert result["status"] in {"OPTIMAL", "FEASIBLE"}
    assert result["distance_source"] == "haversine_fallback"

    served = []
    for route in result["routes"]:
        assert route["assigned_demand"] <= route["capacity"]
        assert route["remaining_capacity"] == route["capacity"] - route["assigned_demand"]
        assert route["utilization_pct"] >= 0
        # Route starts and ends at assigned depot
        assert route["waypoints"][0] == route["waypoints"][-1]
        assert route["waypoints"][0] == [route["depot_latitude"], route["depot_longitude"]]
        served.extend(route["customer_sequence"])

    expected = {c["customer_id"] for c in customers}
    assert len(served) == len(expected)
    assert set(served) == expected

    # Before-and-after comparison must be real and computed
    comp = result["comparison"]
    assert comp is not None
    assert comp["baseline_distance_km"] > 0
    assert comp["optimized_distance_km"] > 0
    assert comp["optimized_distance_km"] <= comp["baseline_distance_km"]
    expected_saved = round(comp["baseline_distance_km"] - comp["optimized_distance_km"], 2)
    assert comp["distance_saved_km"] == expected_saved


def test_different_vehicle_capacities():
    depots = [
        {"depot_id": "D1", "name": "North", "latitude": 13.03, "longitude": 77.59},
        {"depot_id": "D2", "name": "South", "latitude": 12.85, "longitude": 77.66},
    ]
    customers = [
        {"customer_id": "C1", "name": "A", "latitude": 13.05, "longitude": 77.60, "demand": 15},
        {"customer_id": "C2", "name": "B", "latitude": 13.01, "longitude": 77.58, "demand": 20},
        {"customer_id": "C3", "name": "C", "latitude": 12.87, "longitude": 77.64, "demand": 50},
    ]
    vehicles = [
        {"vehicle_id": "V_SMALL", "capacity": 40, "depot_id": "D1", "cost_per_km": 10.0, "available": True},
        {"vehicle_id": "V_LARGE", "capacity": 80, "depot_id": "D2", "cost_per_km": 18.0, "available": True},
    ]
    result = solve_mdcvrp(depots, customers, vehicles, time_limit_seconds=3, use_osrm=False)
    assert result["feasible"] is True
    for r in result["routes"]:
        assert r["assigned_demand"] <= r["capacity"]
    # C3 (50 units) cannot fit in V_SMALL (40), must be assigned to V_LARGE
    v_large = next(r for r in result["routes"] if r["vehicle_id"] == "V_LARGE")
    assert "C3" in v_large["customer_sequence"]


def test_customer_demand_exceeding_vehicle_capacity():
    depots, customers, vehicles = load_demo_dataset()
    customers[0] = {**customers[0], "demand": 999}
    result = solve_mdcvrp(depots, customers, vehicles, time_limit_seconds=2, use_osrm=False)
    assert result["feasible"] is False
    assert result["status"] == "INFEASIBLE"
    assert any("exceeds maximum available vehicle capacity" in e for e in result["errors"])


def test_insufficient_total_fleet_capacity():
    depots, customers, vehicles = load_demo_dataset()
    # Shrink every vehicle capacity so individual orders fit, but total capacity < total demand
    shrunk = [{**v, "capacity": 50} for v in vehicles]  # 300 total vs 536 demand
    result = solve_mdcvrp(depots, customers, shrunk, time_limit_seconds=2, use_osrm=False)
    assert result["feasible"] is False
    assert result["status"] == "INFEASIBLE"
    assert any("Insufficient total fleet capacity" in e for e in result["errors"])


def test_missing_customer_coordinates():
    depots, customers, vehicles = load_demo_dataset()
    customers[0] = {**customers[0], "latitude": None}
    result = solve_mdcvrp(depots, customers, vehicles, time_limit_seconds=2, use_osrm=False)
    assert result["feasible"] is False
    assert result["status"] == "INVALID_INPUT"
    assert any("invalid or missing latitude" in e for e in result["errors"])


def test_invalid_input_data():
    depots = [{"depot_id": "D1", "name": "Bad Depot", "latitude": 120.0, "longitude": 77.5}]
    customers = [{"customer_id": "C1", "name": "Bad Cust", "latitude": 12.9, "longitude": 77.6, "demand": -5}]
    vehicles = [{"vehicle_id": "V1", "capacity": 0, "depot_id": "D_MISSING", "cost_per_km": -3.0, "available": True}]
    result = solve_mdcvrp(depots, customers, vehicles, time_limit_seconds=2, use_osrm=False)
    assert result["feasible"] is False
    assert result["status"] == "INVALID_INPUT"
    assert len(result["errors"]) >= 4


def test_unavailable_vehicles_all_disabled():
    depots, customers, vehicles = load_demo_dataset()
    disabled = [{**v, "available": False} for v in vehicles]
    result = solve_mdcvrp(depots, customers, disabled, time_limit_seconds=2, use_osrm=False)
    assert result["feasible"] is False
    assert result["status"] == "INFEASIBLE"
    assert any("No vehicles are currently available" in e for e in result["errors"])


def test_unavailable_subset_of_vehicles_still_solves():
    depots, customers, vehicles = load_demo_dataset()
    # Disable V6 (120 cap) -> remaining 630 cap >= 536 demand
    modified = [{**v, "available": (v["vehicle_id"] != "V6")} for v in vehicles]
    result = solve_mdcvrp(depots, customers, modified, time_limit_seconds=3, use_osrm=False)
    assert result["feasible"] is True
    active_ids = {r["vehicle_id"] for r in result["routes"]}
    assert "V6" not in active_ids
    assert len(result["unavailable_vehicles"]) == 1


def test_osrm_service_failure_falls_back_to_haversine():
    depots, customers, vehicles = load_demo_dataset()
    with patch("backend.services.distance_matrix.requests.get", side_effect=ConnectionError("OSRM offline")):
        result = solve_mdcvrp(
            depots=depots,
            customers=customers,
            vehicles=vehicles,
            time_limit_seconds=3,
            use_osrm=True,
            fetch_geometry=False,
        )
    assert result["feasible"] is True
    assert result["distance_source"] == "haversine_fallback"
    assert "OSRM" in (result["fallback_reason"] or "")


def test_optimization_timeout_parameter_is_honored():
    depots, customers, vehicles = load_demo_dataset()
    # Confirm minimum valid time limit executes cleanly and reports timeout config
    result = solve_mdcvrp(depots, customers, vehicles, time_limit_seconds=1, use_osrm=False)
    assert result["time_limit_seconds"] == 1
    assert result["status"] in {"OPTIMAL", "FEASIBLE", "TIMEOUT", "INFEASIBLE"}


def test_leased_and_spot_fleet_cost_comparison():
    depots, customers, vehicles = load_demo_dataset()
    result = solve_mdcvrp(depots, customers, vehicles, time_limit_seconds=4, use_osrm=False)
    assert result["feasible"] is True
    fc = result["fleet_comparison"]
    assert fc is not None
    assert fc["leased"]["vehicles_available"] == 3
    assert fc["spot"]["vehicles_available"] == 3
    # Demand (536) > leased capacity (400), so at least 1 spot vehicle must be hired
    assert fc["leased"]["vehicles_used"] >= 1
    assert fc["spot"]["vehicles_used"] >= 1
    assert round(fc["leased"]["total_cost"] + fc["spot"]["total_cost"], 2) == fc["total_cost"]
    assert round(fc["leased"]["fixed_cost"] + fc["spot"]["fixed_cost"], 2) == fc["total_fixed_cost"]
    assert round(fc["leased"]["variable_cost"] + fc["spot"]["variable_cost"], 2) == fc["total_variable_cost"]
    # Cost shares sum to ~100%
    assert abs((fc["leased"]["cost_share_pct"] + fc["spot"]["cost_share_pct"]) - 100.0) <= 0.1
    # Optimizer should match or beat baseline on total cost
    assert result["comparison"]["optimized_cost"] <= result["comparison"]["baseline_cost"]
