"""Input data validation and feasibility pre-checks for RouteOpt AI."""

from __future__ import annotations

import math
from typing import Any, Dict, List, Tuple


def _is_valid_coord(value: Any, low: float, high: float) -> bool:
    if value is None or isinstance(value, bool):
        return False
    try:
        num = float(value)
    except (TypeError, ValueError):
        return False
    return math.isfinite(num) and low <= num <= high


def validate_entities(
    depots: List[Dict[str, Any]],
    customers: List[Dict[str, Any]],
    vehicles: List[Dict[str, Any]],
) -> List[str]:
    """Validate structural integrity and coordinate ranges for all input records."""
    errors: List[str] = []

    if not depots:
        errors.append("At least one depot is required.")
    if not customers:
        errors.append("At least one customer is required.")
    if not vehicles:
        errors.append("At least one vehicle is required.")

    depot_ids = set()
    for i, d in enumerate(depots):
        did = str(d.get("depot_id", "")).strip()
        if not did:
            errors.append(f"Depot row {i + 1}: depot_id is missing.")
        elif did in depot_ids:
            errors.append(f"Duplicate depot_id '{did}'.")
        depot_ids.add(did)

        if not _is_valid_coord(d.get("latitude"), -90.0, 90.0):
            errors.append(f"Depot '{did or i + 1}': invalid or missing latitude.")
        if not _is_valid_coord(d.get("longitude"), -180.0, 180.0):
            errors.append(f"Depot '{did or i + 1}': invalid or missing longitude.")

    customer_ids = set()
    for i, c in enumerate(customers):
        cid = str(c.get("customer_id", "")).strip()
        if not cid:
            errors.append(f"Customer row {i + 1}: customer_id is missing.")
        elif cid in customer_ids:
            errors.append(f"Duplicate customer_id '{cid}'.")
        customer_ids.add(cid)

        if not _is_valid_coord(c.get("latitude"), -90.0, 90.0):
            errors.append(f"Customer '{cid or i + 1}': invalid or missing latitude.")
        if not _is_valid_coord(c.get("longitude"), -180.0, 180.0):
            errors.append(f"Customer '{cid or i + 1}': invalid or missing longitude.")

        try:
            demand = float(c.get("demand", -1))
            if not math.isfinite(demand) or demand <= 0:
                errors.append(f"Customer '{cid or i + 1}': demand must be a positive number.")
        except (TypeError, ValueError):
            errors.append(f"Customer '{cid or i + 1}': invalid demand value.")

    vehicle_ids = set()
    for i, v in enumerate(vehicles):
        vid = str(v.get("vehicle_id", "")).strip()
        if not vid:
            errors.append(f"Vehicle row {i + 1}: vehicle_id is missing.")
        elif vid in vehicle_ids:
            errors.append(f"Duplicate vehicle_id '{vid}'.")
        vehicle_ids.add(vid)

        dep_ref = str(v.get("depot_id", "")).strip()
        if dep_ref not in depot_ids:
            errors.append(f"Vehicle '{vid or i + 1}': assigned depot '{dep_ref}' does not exist.")

        try:
            cap = float(v.get("capacity", -1))
            if not math.isfinite(cap) or cap <= 0:
                errors.append(f"Vehicle '{vid or i + 1}': capacity must be a positive number.")
        except (TypeError, ValueError):
            errors.append(f"Vehicle '{vid or i + 1}': invalid capacity value.")

        try:
            cost = float(v.get("cost_per_km", -1))
            if not math.isfinite(cost) or cost < 0:
                errors.append(f"Vehicle '{vid or i + 1}': cost_per_km must be zero or positive.")
        except (TypeError, ValueError):
            errors.append(f"Vehicle '{vid or i + 1}': invalid cost_per_km value.")

        try:
            fcost = float(v.get("fixed_cost", 0.0))
            if not math.isfinite(fcost) or fcost < 0:
                errors.append(f"Vehicle '{vid or i + 1}': fixed_cost must be zero or positive.")
        except (TypeError, ValueError):
            errors.append(f"Vehicle '{vid or i + 1}': invalid fixed_cost value.")

        otype = str(v.get("ownership_type", "leased")).strip().lower()
        if otype not in {"leased", "spot"}:
            errors.append(f"Vehicle '{vid or i + 1}': ownership_type must be 'leased' or 'spot'.")

    return errors


def check_capacity_feasibility(
    customers: List[Dict[str, Any]],
    vehicles: List[Dict[str, Any]],
) -> Tuple[bool, List[str]]:
    """Return (is_feasible, reasons) for fleet availability and capacity checks."""
    reasons: List[str] = []
    available = [v for v in vehicles if v.get("available", True)]

    if not available:
        reasons.append("No vehicles are currently available. Enable at least one vehicle to optimize routes.")
        return False, reasons

    max_cap = max(int(v["capacity"]) for v in available)
    total_cap = sum(int(v["capacity"]) for v in available)
    total_demand = sum(int(c["demand"]) for c in customers)

    oversized = [c for c in customers if int(c["demand"]) > max_cap]
    if oversized:
        details = ", ".join(f"{c['customer_id']} ({c['demand']} units)" for c in oversized)
        reasons.append(
            f"Customer demand exceeds maximum available vehicle capacity ({max_cap} units): {details}."
        )

    if total_demand > total_cap:
        deficit = total_demand - total_cap
        reasons.append(
            f"Insufficient total fleet capacity: total demand is {total_demand} units, "
            f"but available capacity is {total_cap} units (short by {deficit} units)."
        )

    return len(reasons) == 0, reasons
