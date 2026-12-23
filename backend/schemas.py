"""Pydantic request and response schemas for RouteOpt AI."""

from __future__ import annotations

from typing import Literal, Optional
from pydantic import BaseModel, Field, field_validator


class DepotBase(BaseModel):
    depot_id: str = Field(..., min_length=1, max_length=32, description="Unique depot ID")
    name: str = Field(..., min_length=1, max_length=120, description="Depot name")
    latitude: float = Field(..., ge=-90.0, le=90.0, description="Latitude in degrees")
    longitude: float = Field(..., ge=-180.0, le=180.0, description="Longitude in degrees")

    @field_validator("depot_id", "name")
    @classmethod
    def strip_non_empty(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Field cannot be blank")
        return cleaned


class DepotCreate(DepotBase):
    pass


class DepotUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=120)
    latitude: Optional[float] = Field(None, ge=-90.0, le=90.0)
    longitude: Optional[float] = Field(None, ge=-180.0, le=180.0)


class DepotResponse(DepotBase):
    pass


class CustomerBase(BaseModel):
    customer_id: str = Field(..., min_length=1, max_length=32, description="Unique customer ID")
    name: str = Field(..., min_length=1, max_length=120, description="Customer name")
    latitude: float = Field(..., ge=-90.0, le=90.0, description="Latitude in degrees")
    longitude: float = Field(..., ge=-180.0, le=180.0, description="Longitude in degrees")
    demand: int = Field(..., gt=0, le=1_000_000, description="Delivery demand (units)")

    @field_validator("customer_id", "name")
    @classmethod
    def strip_non_empty(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Field cannot be blank")
        return cleaned


class CustomerCreate(CustomerBase):
    pass


class CustomerUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=120)
    latitude: Optional[float] = Field(None, ge=-90.0, le=90.0)
    longitude: Optional[float] = Field(None, ge=-180.0, le=180.0)
    demand: Optional[int] = Field(None, gt=0, le=1_000_000)


class CustomerResponse(CustomerBase):
    pass


class VehicleBase(BaseModel):
    vehicle_id: str = Field(..., min_length=1, max_length=32, description="Unique vehicle ID")
    capacity: int = Field(..., gt=0, le=1_000_000, description="Maximum load capacity")
    depot_id: str = Field(..., min_length=1, max_length=32, description="Assigned starting depot ID")
    cost_per_km: float = Field(..., ge=0.0, le=100_000.0, description="Operating cost per kilometre")
    fixed_cost: float = Field(default=0.0, ge=0.0, le=1_000_000.0, description="Fixed dispatch/lease or spot hire cost per trip")
    ownership_type: Literal["leased", "spot"] = Field(default="leased", description="Fleet type: leased or spot")
    available: bool = Field(default=True, description="Whether the vehicle is available")

    @field_validator("vehicle_id", "depot_id")
    @classmethod
    def strip_non_empty(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Field cannot be blank")
        return cleaned


class VehicleCreate(VehicleBase):
    pass


class VehicleUpdate(BaseModel):
    capacity: Optional[int] = Field(None, gt=0, le=1_000_000)
    depot_id: Optional[str] = Field(None, min_length=1, max_length=32)
    cost_per_km: Optional[float] = Field(None, ge=0.0, le=100_000.0)
    fixed_cost: Optional[float] = Field(None, ge=0.0, le=1_000_000.0)
    ownership_type: Optional[Literal["leased", "spot"]] = None
    available: Optional[bool] = None


class VehicleResponse(VehicleBase):
    pass


class OptimizeRequest(BaseModel):
    time_limit_seconds: int = Field(default=5, ge=1, le=60, description="OR-Tools solver time limit (seconds)")
    use_osrm: bool = Field(default=True, description="Attempt OSRM road distance matrix before Haversine fallback")
    service_time_minutes: int = Field(default=10, ge=0, le=120, description="Estimated service time per customer stop (minutes)")
    label: str = Field(default="Optimization Run", min_length=1, max_length=80)


class ForecastRequest(BaseModel):
    days_history: int = Field(default=90, ge=30, le=365, description="Synthetic history window in days")
    horizon_days: int = Field(default=1, ge=1, le=7, description="Forecast horizon in days")
    apply_to_customers: bool = Field(default=False, description="Optionally overwrite customer demands with predictions")
