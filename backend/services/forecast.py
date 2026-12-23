"""Optional Phase 7: LightGBM Demand Forecasting Module (separate from core optimizer).

Uses clearly labelled SYNTHETIC historical shipment data derived from the current
customers and depots when real historical logs are unavailable.
"""

from __future__ import annotations

import math
from datetime import date, timedelta
from typing import Any, Dict, List

import numpy as np
import pandas as pd

try:
    import lightgbm as lgb
    LIGHTGBM_AVAILABLE = True
except Exception:
    lgb = None  # type: ignore[assignment]
    LIGHTGBM_AVAILABLE = False

try:
    from sklearn.metrics import mean_absolute_error, mean_squared_error
    SKLEARN_AVAILABLE = True
except Exception:
    mean_absolute_error = None  # type: ignore[assignment]
    mean_squared_error = None  # type: ignore[assignment]
    SKLEARN_AVAILABLE = False


# Sample holiday dates (month, day) for synthetic calendar indicator
SYNTHETIC_HOLIDAYS = {(1, 1), (1, 26), (5, 1), (8, 15), (10, 2), (11, 1), (12, 25)}


def _nearest_depot_id(customer: Dict[str, Any], depots: List[Dict[str, Any]]) -> str:
    best_id = depots[0]["depot_id"]
    best_d = float("inf")
    clat, clon = float(customer["latitude"]), float(customer["longitude"])
    for d in depots:
        dist = (clat - float(d["latitude"])) ** 2 + (clon - float(d["longitude"])) ** 2
        if dist < best_d:
            best_d = dist
            best_id = d["depot_id"]
    return best_id


def generate_synthetic_history(
    customers: List[Dict[str, Any]],
    depots: List[Dict[str, Any]],
    days_history: int = 90,
    seed: int = 42,
) -> pd.DataFrame:
    """Create reproducible synthetic daily demand history for each customer."""
    rng = np.random.default_rng(seed)
    end_date = date.today() - timedelta(days=1)
    dates = [end_date - timedelta(days=i) for i in range(days_history - 1, -1, -1)]

    customer_depot = {c["customer_id"]: _nearest_depot_id(c, depots) for c in customers}

    rows: List[Dict[str, Any]] = []
    for d in dates:
        dow = d.weekday()
        month = d.month
        is_holiday = 1 if (d.month, d.day) in SYNTHETIC_HOLIDAYS else 0
        # Realistic weekly & seasonal multipliers
        dow_factor = [1.02, 0.96, 1.00, 1.04, 1.15, 1.22, 0.85][dow]
        month_factor = 1.0 + 0.08 * math.sin((2.0 * math.pi * month) / 12.0)
        holiday_factor = 1.18 if is_holiday else 1.0

        for c in customers:
            base = float(c["demand"])
            noise = rng.normal(0.0, max(1.5, base * 0.12))
            demand = max(1, int(round(base * dow_factor * month_factor * holiday_factor + noise)))
            rows.append(
                {
                    "date": d,
                    "customer_id": c["customer_id"],
                    "customer_name": c["name"],
                    "depot_id": customer_depot[c["customer_id"]],
                    "demand": demand,
                    "day_of_week": dow,
                    "month": month,
                    "is_holiday": is_holiday,
                }
            )
    return pd.DataFrame(rows)


def _engineer_features(df: pd.DataFrame) -> pd.DataFrame:
    """Build lag, rolling, calendar, and depot-level demand features."""
    work = df.sort_values(["customer_id", "date"]).copy()
    work["lag_1"] = work.groupby("customer_id")["demand"].shift(1)
    work["lag_7"] = work.groupby("customer_id")["demand"].shift(7)
    work["rolling_mean_7"] = (
        work.groupby("customer_id")["demand"]
        .transform(lambda s: s.shift(1).rolling(7, min_periods=1).mean())
    )

    depot_daily = (
        work.groupby(["depot_id", "date"], as_index=False)["demand"]
        .sum()
        .rename(columns={"demand": "depot_demand"})
        .sort_values(["depot_id", "date"])
    )
    depot_daily["depot_demand_lag_1"] = depot_daily.groupby("depot_id")["depot_demand"].shift(1)
    work = work.merge(
        depot_daily[["depot_id", "date", "depot_demand_lag_1"]],
        on=["depot_id", "date"],
        how="left",
    )

    cust_codes = {cid: idx for idx, cid in enumerate(sorted(work["customer_id"].unique()))}
    depot_codes = {did: idx for idx, did in enumerate(sorted(work["depot_id"].unique()))}
    work["customer_code"] = work["customer_id"].map(cust_codes)
    work["depot_code"] = work["depot_id"].map(depot_codes)
    return work


FEATURE_COLS = [
    "lag_1",
    "lag_7",
    "rolling_mean_7",
    "day_of_week",
    "month",
    "is_holiday",
    "depot_demand_lag_1",
    "customer_code",
    "depot_code",
]


def run_demand_forecast(
    customers: List[Dict[str, Any]],
    depots: List[Dict[str, Any]],
    days_history: int = 90,
    horizon_days: int = 1,
) -> Dict[str, Any]:
    """Train a LightGBM regressor on synthetic historical demand and forecast next demand."""
    if not LIGHTGBM_AVAILABLE:
        return {
            "available": False,
            "data_source": "synthetic",
            "message": (
                "LightGBM is not installed in this environment. Install it with "
                "`pip install lightgbm scikit-learn` to enable demand forecasting."
            ),
            "predictions": [],
            "metrics": None,
            "feature_importance": [],
            "history_preview": [],
        }

    if not customers or not depots:
        return {
            "available": True,
            "data_source": "synthetic",
            "message": "Load depots and customers before running demand forecasting.",
            "predictions": [],
            "metrics": None,
            "feature_importance": [],
            "history_preview": [],
        }

    raw_df = generate_synthetic_history(customers, depots, days_history=days_history)
    feat_df = _engineer_features(raw_df).dropna(subset=FEATURE_COLS).copy()

    # Time-based train/validation split (last 14 days for validation)
    unique_dates = sorted(feat_df["date"].unique())
    split_idx = max(1, len(unique_dates) - 14)
    cutoff_date = unique_dates[split_idx]
    train_df = feat_df[feat_df["date"] < cutoff_date]
    val_df = feat_df[feat_df["date"] >= cutoff_date]

    params = {
        "objective": "regression",
        "metric": "rmse",
        "learning_rate": 0.05,
        "num_leaves": 15,
        "seed": 42,
        "verbose": -1,
    }
    train_ds = lgb.Dataset(train_df[FEATURE_COLS], label=train_df["demand"])
    model = lgb.train(params, train_ds, num_boost_round=120)
    val_preds = np.clip(model.predict(val_df[FEATURE_COLS]), 1, None)

    mae = float(np.mean(np.abs(val_df["demand"].to_numpy() - val_preds)))
    rmse = float(np.sqrt(np.mean((val_df["demand"].to_numpy() - val_preds) ** 2)))
    if SKLEARN_AVAILABLE and mean_absolute_error is not None and mean_squared_error is not None:
        mae = float(mean_absolute_error(val_df["demand"], val_preds))
        rmse = float(np.sqrt(mean_squared_error(val_df["demand"], val_preds)))

    mape = float(
        np.mean(
            np.abs(val_df["demand"].to_numpy() - val_preds)
            / np.maximum(val_df["demand"].to_numpy(), 1.0)
        )
        * 100.0
    )

    # Retrain on full feature set for next-day / horizon prediction
    full_ds = lgb.Dataset(feat_df[FEATURE_COLS], label=feat_df["demand"])
    full_model = lgb.train(params, full_ds, num_boost_round=120)

    cust_codes = {cid: idx for idx, cid in enumerate(sorted(raw_df["customer_id"].unique()))}
    depot_codes = {did: idx for idx, did in enumerate(sorted(raw_df["depot_id"].unique()))}
    target_date = date.today() + timedelta(days=horizon_days - 1)
    customer_by_id = {c["customer_id"]: c for c in customers}

    last_depot_totals = (
        raw_df.groupby(["depot_id", "date"])["demand"]
        .sum()
        .groupby("depot_id")
        .last()
        .to_dict()
    )

    predictions: List[Dict[str, Any]] = []
    for cid in sorted(customer_by_id.keys()):
        c_hist = raw_df[raw_df["customer_id"] == cid].sort_values("date")
        did = str(c_hist["depot_id"].iloc[-1])
        lag_1 = float(c_hist["demand"].iloc[-1])
        lag_7 = float(c_hist["demand"].iloc[-7]) if len(c_hist) >= 7 else lag_1
        rolling_7 = float(c_hist["demand"].tail(7).mean())

        row_df = pd.DataFrame(
            [
                {
                    "lag_1": lag_1,
                    "lag_7": lag_7,
                    "rolling_mean_7": rolling_7,
                    "day_of_week": target_date.weekday(),
                    "month": target_date.month,
                    "is_holiday": 1 if (target_date.month, target_date.day) in SYNTHETIC_HOLIDAYS else 0,
                    "depot_demand_lag_1": float(last_depot_totals.get(did, 0.0)),
                    "customer_code": cust_codes[cid],
                    "depot_code": depot_codes[did],
                }
            ]
        )
        pred_val = max(1, int(round(float(full_model.predict(row_df[FEATURE_COLS])[0]))))
        current_demand = int(customer_by_id[cid]["demand"])
        delta = pred_val - current_demand
        if delta > 0:
            delta_label = "Demand Increased"
        elif delta < 0:
            delta_label = "Demand Decreased"
        else:
            delta_label = "No Change"
        predictions.append(
            {
                "customer_id": cid,
                "customer_name": customer_by_id[cid]["name"],
                "depot_id": did,
                "current_demand": current_demand,
                "predicted_demand": pred_val,
                "delta": delta,
                "delta_label": delta_label,
                "delta_pct": round((delta / current_demand) * 100.0, 1) if current_demand > 0 else 0.0,
                "lag_1": round(lag_1, 1),
                "lag_7": round(lag_7, 1),
                "rolling_mean_7": round(rolling_7, 1),
            }
        )

    importances = [
        {"feature": col, "importance": int(imp)}
        for col, imp in sorted(
            zip(FEATURE_COLS, full_model.feature_importance(importance_type="split")),
            key=lambda x: x[1],
            reverse=True,
        )
    ]

    # Daily aggregate 21-day trend with REAL LightGBM predicted demand per day
    trend_df = feat_df.copy()
    trend_df["predicted"] = np.clip(full_model.predict(trend_df[FEATURE_COLS]), 1, None)
    # Prefer out-of-sample validation model predictions for validation dates so the
    # chart shows honest LightGBM predictions alongside actual daily totals.
    val_date_set = set(val_df["date"].unique())
    is_val = trend_df["date"].isin(val_date_set)
    if is_val.any():
        trend_df.loc[is_val, "predicted"] = np.clip(
            model.predict(trend_df.loc[is_val, FEATURE_COLS]), 1, None
        )

    daily_trend = (
        trend_df.groupby("date", as_index=False)[["demand", "predicted"]]
        .sum()
        .sort_values("date")
        .tail(21)
    )
    history_preview = [
        {
            "date": str(r["date"]),
            "total_demand": int(round(float(r["demand"]))),
            "predicted_demand": int(round(float(r["predicted"]))),
            "is_forecast_day": False,
        }
        for _, r in daily_trend.iterrows()
    ]
    total_next_predicted = sum(int(p["predicted_demand"]) for p in predictions)
    history_preview.append(
        {
            "date": str(target_date),
            "total_demand": None,
            "predicted_demand": int(total_next_predicted),
            "is_forecast_day": True,
        }
    )

    return {
        "available": True,
        "data_source": "synthetic",
        "model": "LightGBM Regressor",
        "target_date": str(target_date),
        "days_history": days_history,
        "horizon_days": horizon_days,
        "message": (
            f"Trained LightGBM on {days_history} days of SYNTHETIC historical shipment data "
            f"and predicted demand for {len(predictions)} customers ({target_date})."
        ),
        "metrics": {
            "mae": round(mae, 2),
            "rmse": round(rmse, 2),
            "mape_pct": round(mape, 2),
            "train_rows": int(len(train_df)),
            "validation_rows": int(len(val_df)),
        },
        "predictions": predictions,
        "feature_importance": importances,
        "history_preview": history_preview,
    }
