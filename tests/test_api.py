"""End-to-end FastAPI tests covering CRUD, CSV upload, optimization, analytics, and exports."""

from __future__ import annotations

import os
import tempfile
from pathlib import Path

from fastapi.testclient import TestClient

from backend.database import init_db
from backend.main import app


def _make_client():
    tmp = tempfile.NamedTemporaryFile(suffix=".db", delete=False)
    tmp.close()
    os.environ["ROUTEOPT_DB_PATH"] = tmp.name
    init_db()
    return TestClient(app), Path(tmp.name)


def test_full_api_workflow():
    client, db_path = _make_client()
    try:
        # Health
        r = client.get("/api/health")
        assert r.status_code == 200
        assert r.json()["status"] == "ok"

        # Demo data
        r = client.post("/api/demo-data")
        assert r.status_code == 200
        assert r.json()["counts"] == {"depots": 3, "customers": 18, "vehicles": 6}

        # List entities
        assert len(client.get("/api/depots").json()) == 3
        assert len(client.get("/api/customers").json()) == 18
        assert len(client.get("/api/vehicles").json()) == 6

        # CRUD Depot
        r = client.post(
            "/api/depots",
            json={"depot_id": "D4", "name": "West Hub", "latitude": 12.96, "longitude": 77.52},
        )
        assert r.status_code == 201
        r = client.put("/api/depots/D4", json={"name": "West Hub Updated"})
        assert r.status_code == 200
        assert r.json()["name"] == "West Hub Updated"
        assert client.delete("/api/depots/D4").status_code == 200

        # CRUD Customer
        r = client.post(
            "/api/customers",
            json={"customer_id": "C99", "name": "Test Stop", "latitude": 12.95, "longitude": 77.60, "demand": 15},
        )
        assert r.status_code == 201
        r = client.put("/api/customers/C99", json={"demand": 22})
        assert r.status_code == 200
        assert r.json()["demand"] == 22
        assert client.delete("/api/customers/C99").status_code == 200

        # CRUD Vehicle (leased/spot + fixed cost)
        r = client.post(
            "/api/vehicles",
            json={
                "vehicle_id": "V99",
                "capacity": 90,
                "depot_id": "D1",
                "cost_per_km": 11.5,
                "fixed_cost": 150.0,
                "ownership_type": "spot",
                "available": True,
            },
        )
        assert r.status_code == 201
        assert r.json()["ownership_type"] == "spot"
        assert r.json()["fixed_cost"] == 150.0
        r = client.put("/api/vehicles/V99", json={"available": False, "ownership_type": "leased"})
        assert r.status_code == 200
        assert r.json()["available"] is False
        assert r.json()["ownership_type"] == "leased"
        assert client.delete("/api/vehicles/V99").status_code == 200

        # Optimize (with Haversine for deterministic offline test)
        r = client.post(
            "/api/optimize",
            json={"time_limit_seconds": 3, "use_osrm": False, "label": "Test Run"},
        )
        assert r.status_code == 200
        opt = r.json()
        assert opt["feasible"] is True
        assert opt["run_id"] >= 1
        assert len(opt["routes"]) == 6

        # Routes & history
        r = client.get("/api/routes")
        assert r.status_code == 200
        assert r.json()["feasible"] is True
        hist = client.get("/api/routes/history").json()
        assert len(hist) >= 1

        # Analytics
        an = client.get("/api/analytics").json()
        assert an["overview"]["total_depots"] == 3
        assert an["overview"]["total_customers"] == 18
        assert an["overview"]["optimized_distance_km"] > 0
        assert len(an["vehicle_utilization"]) == 6

        # CSV Exports
        for export_type in ("routes", "assignments", "summary"):
            er = client.get(f"/api/export?type={export_type}")
            assert er.status_code == 200
            assert "text/csv" in er.headers["content-type"]
            assert len(er.text.strip().splitlines()) >= 2

        # Validation error (invalid latitude)
        bad = client.post(
            "/api/customers",
            json={"customer_id": "BAD", "name": "Bad", "latitude": 999.0, "longitude": 77.0, "demand": 10},
        )
        assert bad.status_code == 422

        # CSV upload test
        csv_content = (
            "customer_id,name,latitude,longitude,demand\n"
            "C1,Alpha,13.01,77.59,20\n"
            "C2,Beta,12.95,77.63,25\n"
        )
        ur = client.post(
            "/api/upload",
            data={"entity_type": "customers"},
            files={"file": ("customers.csv", csv_content.encode("utf-8"), "text/csv")},
        )
        assert ur.status_code == 200
        assert ur.json()["counts"]["customers"] == 2
    finally:
        os.environ.pop("ROUTEOPT_DB_PATH", None)
        if db_path.exists():
            db_path.unlink(missing_ok=True)
