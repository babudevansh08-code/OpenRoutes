"""Vehicle CRUD endpoints."""

from __future__ import annotations

import sqlite3
from typing import List

from fastapi import APIRouter, Depends, HTTPException, status

from backend import models
from backend.database import get_db
from backend.schemas import VehicleCreate, VehicleResponse, VehicleUpdate

router = APIRouter(prefix="/api/vehicles", tags=["Vehicles"])


@router.get("", response_model=List[VehicleResponse])
def list_vehicles(conn: sqlite3.Connection = Depends(get_db)):
    return models.list_vehicles(conn)


@router.post("", response_model=VehicleResponse, status_code=status.HTTP_201_CREATED)
def create_vehicle(payload: VehicleCreate, conn: sqlite3.Connection = Depends(get_db)):
    if models.get_vehicle(conn, payload.vehicle_id):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Vehicle '{payload.vehicle_id}' already exists.",
        )
    if not models.get_depot(conn, payload.depot_id):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Assigned depot '{payload.depot_id}' does not exist.",
        )
    return models.create_vehicle(conn, payload.model_dump())


@router.put("/{vehicle_id}", response_model=VehicleResponse)
def update_vehicle(vehicle_id: str, payload: VehicleUpdate, conn: sqlite3.Connection = Depends(get_db)):
    data = payload.model_dump(exclude_none=True)
    if "depot_id" in data and not models.get_depot(conn, data["depot_id"]):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Assigned depot '{data['depot_id']}' does not exist.",
        )
    updated = models.update_vehicle(conn, vehicle_id, data)
    if not updated:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Vehicle '{vehicle_id}' not found.",
        )
    return updated


@router.delete("/{vehicle_id}")
def delete_vehicle(vehicle_id: str, conn: sqlite3.Connection = Depends(get_db)):
    if not models.delete_vehicle(conn, vehicle_id):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Vehicle '{vehicle_id}' not found.",
        )
    return {"deleted": True, "vehicle_id": vehicle_id}
