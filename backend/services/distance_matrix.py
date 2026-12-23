"""Distance matrix calculation using OSRM with Haversine straight-line fallback."""

from __future__ import annotations

import math
import time
from typing import Any, Dict, List, Optional, Tuple
import requests

OSRM_BASE_URL = "https://router.project-osrm.org"
_CACHE_TTL_SECONDS = 300.0
_OSRM_COOLDOWN_SECONDS = 30.0
_osrm_cooldown_until = 0.0
_TABLE_CACHE: Dict[Tuple, Tuple[float, List[List[float]], List[List[float]]]] = {}
_ROUTE_ALTS_CACHE: Dict[Tuple, Tuple[float, List[Dict[str, Any]]]] = {}


def _coords_key(points: List[Tuple[float, float]]) -> Tuple:
    return tuple((round(float(lat), 5), round(float(lon), 5)) for lat, lon in points)


def _osrm_available() -> bool:
    return time.monotonic() >= _osrm_cooldown_until


def _mark_osrm_failure() -> None:
    global _osrm_cooldown_until
    _osrm_cooldown_until = time.monotonic() + _OSRM_COOLDOWN_SECONDS


def haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Compute great-circle distance between two lat/lon coordinates in kilometres."""
    r = 6371.0088
    phi1 = math.radians(lat1)
    phi2 = math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlambda = math.radians(lon2 - lon1)
    a = (
        math.sin(dphi / 2.0) ** 2
        + math.cos(phi1) * math.cos(phi2) * math.sin(dlambda / 2.0) ** 2
    )
    c = 2.0 * math.atan2(math.sqrt(a), math.sqrt(1.0 - a))
    return r * c


def compute_haversine_matrix(locations: List[Dict[str, Any]]) -> List[List[float]]:
    """Build an N x N matrix of straight-line distances in kilometres."""
    n = len(locations)
    matrix = [[0.0] * n for _ in range(n)]
    for i in range(n):
        for j in range(n):
            if i == j:
                continue
            matrix[i][j] = round(
                haversine_km(
                    float(locations[i]["latitude"]),
                    float(locations[i]["longitude"]),
                    float(locations[j]["latitude"]),
                    float(locations[j]["longitude"]),
                ),
                4,
            )
    return matrix


DEFAULT_AVG_SPEED_KMH = 28.0


def compute_haversine_duration_matrix(
    distance_matrix_km: List[List[float]],
    avg_speed_kmh: float = DEFAULT_AVG_SPEED_KMH,
) -> List[List[float]]:
    """Estimate travel duration matrix (minutes) from a distance matrix (km)."""
    safe_speed = max(avg_speed_kmh, 1.0)
    return [
        [round((val / safe_speed) * 60.0, 2) if i != j else 0.0 for j, val in enumerate(row)]
        for i, row in enumerate(distance_matrix_km)
    ]


def compute_osrm_table(
    locations: List[Dict[str, Any]],
    timeout: float = 3.5,
    base_url: str = OSRM_BASE_URL,
) -> Tuple[List[List[float]], List[List[float]]]:
    """Fetch driving distance (km) and duration (minutes) matrices from OSRM Table API.

    Uses a 5-minute in-memory coordinate cache and fast circuit breaker so slow or
    offline OSRM servers never hang optimization.
    """
    if len(locations) < 2:
        zeros = [[0.0] * len(locations) for _ in range(len(locations))]
        return zeros, zeros

    if not _osrm_available():
        raise RuntimeError("OSRM temporarily unavailable (circuit breaker cooldown active).")

    key = _coords_key([(float(loc["latitude"]), float(loc["longitude"])) for loc in locations])
    cached = _TABLE_CACHE.get(key)
    if cached and (time.monotonic() - cached[0]) < _CACHE_TTL_SECONDS:
        return cached[1], cached[2]

    # Public OSRM table service safely handles up to ~100 coordinates.
    if len(locations) > 100:
        raise RuntimeError(
            f"Location count ({len(locations)}) exceeds public OSRM table limit (100)."
        )

    coords = ";".join(
        f"{float(loc['longitude']):.6f},{float(loc['latitude']):.6f}" for loc in locations
    )
    url = f"{base_url.rstrip('/')}/table/v1/driving/{coords}"
    params = {"annotations": "distance,duration"}

    try:
        resp = requests.get(url, params=params, timeout=timeout)
        resp.raise_for_status()
        payload = resp.json()
    except Exception as exc:
        _mark_osrm_failure()
        raise RuntimeError(f"OSRM request failed: {exc}") from exc

    if payload.get("code") != "Ok" or "distances" not in payload:
        raise RuntimeError(f"OSRM returned invalid response: {payload.get('message', payload.get('code'))}")

    distances_m = payload["distances"]
    durations_s = payload.get("durations")
    if len(distances_m) != len(locations):
        raise RuntimeError("OSRM distance matrix dimensions do not match locations.")

    dist_matrix: List[List[float]] = []
    dur_matrix: List[List[float]] = []
    for i, row in enumerate(distances_m):
        if len(row) != len(locations):
            raise RuntimeError("OSRM distance matrix row length mismatch.")
        km_row: List[float] = []
        min_row: List[float] = []
        s_row = durations_s[i] if durations_s and len(durations_s) == len(locations) else None
        for j, meters in enumerate(row):
            if i == j:
                km_row.append(0.0)
                min_row.append(0.0)
            elif meters is None:
                # Pairwise fallback only if OSRM couldn't snap a single leg
                km = round(
                    haversine_km(
                        float(locations[i]["latitude"]),
                        float(locations[i]["longitude"]),
                        float(locations[j]["latitude"]),
                        float(locations[j]["longitude"]),
                    ),
                    4,
                )
                km_row.append(km)
                min_row.append(round((km / DEFAULT_AVG_SPEED_KMH) * 60.0, 2))
            else:
                km = round(float(meters) / 1000.0, 4)
                km_row.append(km)
                sec = s_row[j] if s_row and len(s_row) == len(locations) else None
                if sec is None:
                    min_row.append(round((km / DEFAULT_AVG_SPEED_KMH) * 60.0, 2))
                else:
                    min_row.append(round(float(sec) / 60.0, 2))
        dist_matrix.append(km_row)
        dur_matrix.append(min_row)
    _TABLE_CACHE[key] = (time.monotonic(), dist_matrix, dur_matrix)
    return dist_matrix, dur_matrix


def compute_osrm_matrix(
    locations: List[Dict[str, Any]],
    timeout: float = 8.0,
    base_url: str = OSRM_BASE_URL,
) -> List[List[float]]:
    """Fetch driving distance matrix (km) from OSRM Table API."""
    dist_matrix, _dur_matrix = compute_osrm_table(locations, timeout=timeout, base_url=base_url)
    return dist_matrix


def get_distance_and_duration_matrices(
    locations: List[Dict[str, Any]],
    use_osrm: bool = True,
    timeout: float = 3.5,
    base_url: str = OSRM_BASE_URL,
) -> Tuple[List[List[float]], List[List[float]], str, Optional[str]]:
    """Compute distance (km) and travel duration (minutes) matrices via OSRM or fallback."""
    if use_osrm:
        try:
            dist_matrix, dur_matrix = compute_osrm_table(locations, timeout=timeout, base_url=base_url)
            return dist_matrix, dur_matrix, "osrm", None
        except Exception as exc:
            dist_matrix = compute_haversine_matrix(locations)
            dur_matrix = compute_haversine_duration_matrix(dist_matrix)
            return dist_matrix, dur_matrix, "haversine_fallback", str(exc)
    dist_matrix = compute_haversine_matrix(locations)
    dur_matrix = compute_haversine_duration_matrix(dist_matrix)
    return dist_matrix, dur_matrix, "haversine_fallback", "OSRM disabled by user; using straight-line Haversine distance."


def get_distance_matrix(
    locations: List[Dict[str, Any]],
    use_osrm: bool = True,
    timeout: float = 8.0,
    base_url: str = OSRM_BASE_URL,
) -> Tuple[List[List[float]], str, Optional[str]]:
    """Compute distance matrix via OSRM, falling back cleanly to Haversine.

    Returns:
        (matrix_km, source_label, fallback_reason)
        where source_label is 'osrm' or 'haversine_fallback'.
    """
    if use_osrm:
        try:
            matrix = compute_osrm_matrix(locations, timeout=timeout, base_url=base_url)
            return matrix, "osrm", None
        except Exception as exc:
            return compute_haversine_matrix(locations), "haversine_fallback", str(exc)
    return compute_haversine_matrix(locations), "haversine_fallback", "OSRM disabled by user; using straight-line Haversine distance."


def fetch_osrm_route_alternatives(
    waypoints: List[Tuple[float, float]],
    timeout: float = 2.5,
    base_url: str = OSRM_BASE_URL,
    max_alternatives: int = 3,
) -> List[Dict[str, Any]]:
    """Fetch primary and genuine alternative road-network paths from OSRM Route API.

    Uses an in-memory TTL cache and circuit breaker to keep optimization fast.
    Never fabricates straight-line alternatives. Returns [] if OSRM is unavailable.
    """
    if len(waypoints) < 2 or not _osrm_available():
        return []

    cache_key = _coords_key(waypoints)
    cached = _ROUTE_ALTS_CACHE.get(cache_key)
    if cached and (time.monotonic() - cached[0]) < _CACHE_TTL_SECONDS:
        return cached[1][:max_alternatives]

    def _call_osrm(pts: List[Tuple[float, float]], ask_alts: bool) -> List[Dict[str, Any]]:
        coords = ";".join(f"{lon:.6f},{lat:.6f}" for lat, lon in pts)
        url = f"{base_url.rstrip('/')}/route/v1/driving/{coords}"
        params = {
            "overview": "full",
            "geometries": "geojson",
            "alternatives": str(max_alternatives) if ask_alts else "false",
        }
        resp = requests.get(url, params=params, timeout=timeout)
        resp.raise_for_status()
        payload = resp.json()
        if payload.get("code") != "Ok" or not payload.get("routes"):
            return []
        out: List[Dict[str, Any]] = []
        for r in payload["routes"][:max_alternatives]:
            geo_coords = r.get("geometry", {}).get("coordinates") or []
            if len(geo_coords) < 2:
                continue
            out.append(
                {
                    "distance_km": round(float(r.get("distance", 0.0)) / 1000.0, 2),
                    "duration_minutes": round(float(r.get("duration", 0.0)) / 60.0, 1),
                    "geometry": [[round(pt[1], 6), round(pt[0], 6)] for pt in geo_coords],
                    "legs": r.get("legs") or [],
                }
            )
        return out

    try:
        routes = _call_osrm(waypoints, ask_alts=True)
    except Exception:
        _mark_osrm_failure()
        return []

    if not routes:
        return []

    primary = routes[0]
    results: List[Dict[str, Any]] = [
        {
            "id": "alt-1",
            "label": "Primary Road Route",
            "is_primary": True,
            "distance_km": primary["distance_km"],
            "duration_minutes": primary["duration_minutes"],
            "geometry": primary["geometry"],
            "geometry_source": "osrm",
        }
    ]

    # Case 1: OSRM directly returned multiple full-route alternatives
    seen_sigs = {(round(primary["distance_km"], 1), len(primary["geometry"]))}
    for r in routes[1:]:
        sig = (round(r["distance_km"], 1), len(r["geometry"]))
        if sig in seen_sigs:
            continue
        seen_sigs.add(sig)
        idx = len(results) + 1
        results.append(
            {
                "id": f"alt-{idx}",
                "label": f"Alternative Route {idx - 1}",
                "is_primary": False,
                "distance_km": r["distance_km"],
                "duration_minutes": r["duration_minutes"],
                "geometry": r["geometry"],
                "geometry_source": "osrm",
            }
        )

    # Case 2: OSRM public server typically returns only 1 route for >2 waypoints.
    # Query the longest leg for genuine road alternatives and splice them into the
    # full depot -> customers -> depot sequence, respecting exact delivery order.
    if len(results) == 1 and len(waypoints) > 2:
        try:
            leg_count = len(waypoints) - 1
            best_leg_idx = max(
                range(leg_count),
                key=lambda i: haversine_km(
                    waypoints[i][0], waypoints[i][1], waypoints[i + 1][0], waypoints[i + 1][1]
                ),
            )
            leg_alts = _call_osrm([waypoints[best_leg_idx], waypoints[best_leg_idx + 1]], ask_alts=True)
            if len(leg_alts) > 1:
                prefix_pts: List[List[float]] = []
                prefix_dist = 0.0
                prefix_dur = 0.0
                if best_leg_idx > 0:
                    pref = _call_osrm(waypoints[: best_leg_idx + 1], ask_alts=False)
                    if pref:
                        prefix_pts = pref[0]["geometry"]
                        prefix_dist = pref[0]["distance_km"]
                        prefix_dur = pref[0]["duration_minutes"]
                    else:
                        return results

                suffix_pts: List[List[float]] = []
                suffix_dist = 0.0
                suffix_dur = 0.0
                if best_leg_idx + 1 < len(waypoints) - 1:
                    suff = _call_osrm(waypoints[best_leg_idx + 1 :], ask_alts=False)
                    if suff:
                        suffix_pts = suff[0]["geometry"]
                        suffix_dist = suff[0]["distance_km"]
                        suffix_dur = suff[0]["duration_minutes"]
                    else:
                        return results

                for leg_r in leg_alts[1:]:
                    combined_geo = (
                        (prefix_pts[:-1] if prefix_pts else [])
                        + leg_r["geometry"]
                        + (suffix_pts[1:] if suffix_pts else [])
                    )
                    total_dist = round(prefix_dist + leg_r["distance_km"] + suffix_dist, 2)
                    total_dur = round(prefix_dur + leg_r["duration_minutes"] + suffix_dur, 1)
                    sig = (round(total_dist, 1), len(combined_geo))
                    if sig in seen_sigs or len(combined_geo) < 2:
                        continue
                    seen_sigs.add(sig)
                    idx = len(results) + 1
                    results.append(
                        {
                            "id": f"alt-{idx}",
                            "label": f"Alternative Route {idx - 1}",
                            "is_primary": False,
                            "distance_km": total_dist,
                            "duration_minutes": total_dur,
                            "geometry": combined_geo,
                            "geometry_source": "osrm",
                        }
                    )
                    if len(results) >= max_alternatives:
                        break
        except Exception:
            pass

    final_alts = results[:max_alternatives]
    _ROUTE_ALTS_CACHE[cache_key] = (time.monotonic(), final_alts)
    return final_alts


def fetch_osrm_route_geometry(
    waypoints: List[Tuple[float, float]],
    timeout: float = 6.0,
    base_url: str = OSRM_BASE_URL,
) -> Optional[List[List[float]]]:
    """Fetch road polyline coordinates [[lat, lon], ...] from OSRM Route API.

    Args:
        waypoints: Ordered list of (latitude, longitude) tuples.

    Returns:
        List of [lat, lon] points for Leaflet polyline, or None on failure.
    """
    if len(waypoints) < 2:
        return None
    coords = ";".join(f"{lon:.6f},{lat:.6f}" for lat, lon in waypoints)
    url = f"{base_url.rstrip('/')}/route/v1/driving/{coords}"
    params = {"overview": "full", "geometries": "geojson"}
    try:
        resp = requests.get(url, params=params, timeout=timeout)
        resp.raise_for_status()
        payload = resp.json()
        if payload.get("code") != "Ok" or not payload.get("routes"):
            return None
        geo_coords = payload["routes"][0]["geometry"]["coordinates"]
        # GeoJSON is [lon, lat]; Leaflet expects [lat, lon]
        return [[round(pt[1], 6), round(pt[0], 6)] for pt in geo_coords]
    except Exception:
        return None
