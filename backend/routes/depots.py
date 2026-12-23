"""Depot CRUD endpoints."""

from __future__ import annotations

import sqlite3
from typing import List

from fastapi import APIRouter, Depends, HTTPException, status

from backend import models
from backend.database import get_db
from backend.schemas import DepotCreate, DepotResponse, DepotUpdate

router = APIRouter(prefix="/api/depots", tags=["Depots"])


@router.get("", response_model=List[DepotResponse])
def list_depots(conn: sqlite3.Connection = Depends(get_db)):
    return models.list_depots(conn)


@router.post("", response_model=DepotResponse, status_code=status.HTTP_201_CREATED)
def create_depot(payload: DepotCreate, conn: sqlite3.Connection = Depends(get_db)):
    if models.get_depot(conn, payload.depot_id):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Depot '{payload.depot_id}' already exists.",
        )
    return models.create_depot(conn, payload.model_dump())


@router.put("/{depot_id}", response_model=DepotResponse)
def update_depot(depot_id: str, payload: DepotUpdate, conn: sqlite3.Connection = Depends(get_db)):
    updated = models.update_depot(conn, depot_id, payload.model_dump(exclude_none=True))
    if not updated:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Depot '{depot_id}' not found.",
        )
    return updated


@router.delete("/{depot_id}")
def delete_depot(depot_id: str, conn: sqlite3.Connection = Depends(get_db)):
    if not models.get_depot(conn, depot_id):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Depot '{depot_id}' not found.",
        )
    try:
        models.delete_depot(conn, depot_id)
    except sqlite3.IntegrityError:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=(
                f"Cannot delete depot '{depot_id}' because one or more vehicles "
                "are assigned to it. Reassign or remove those vehicles first."
            ),
        )
    return {"deleted": True, "depot_id": depot_id}
