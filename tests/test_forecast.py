"""Tests for the optional LightGBM demand forecasting module."""

from __future__ import annotations

from backend.services.demo_data import load_demo_dataset
from backend.services.forecast import LIGHTGBM_AVAILABLE, run_demand_forecast


def test_forecast_module_runs_and_labels_synthetic():
    depots, customers, _ = load_demo_dataset()
    result = run_demand_forecast(customers=customers, depots=depots, days_history=60, horizon_days=1)
    assert result["data_source"] == "synthetic"
    if LIGHTGBM_AVAILABLE:
        assert result["available"] is True
        assert len(result["predictions"]) == len(customers)
        assert result["metrics"]["mae"] >= 0
        assert len(result["feature_importance"]) > 0
    else:
        assert result["available"] is False
