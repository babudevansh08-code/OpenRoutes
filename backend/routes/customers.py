"""Customer CRUD endpoints."""

from __future__ import annotations

import sqlite3
from typing import List

from fastapi import APIRouter, Depends, HTTPException, status

from backend import models
from backend.database import get_db
from backend.schemas import CustomerCreate, CustomerResponse, CustomerUpdate

router = APIRouter(prefix="/api/customers", tags=["Customers"])


@router.get("", response_model=List[CustomerResponse])
def list_customers(conn: sqlite3.Connection = Depends(get_db)):
    return models.list_customers(conn)


@router.post("", response_model=CustomerResponse, status_code=status.HTTP_201_CREATED)
def create_customer(payload: CustomerCreate, conn: sqlite3.Connection = Depends(get_db)):
    if models.get_customer(conn, payload.customer_id):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Customer '{payload.customer_id}' already exists.",
        )
    return models.create_customer(conn, payload.model_dump())


@router.put("/{customer_id}", response_model=CustomerResponse)
def update_customer(customer_id: str, payload: CustomerUpdate, conn: sqlite3.Connection = Depends(get_db)):
    updated = models.update_customer(conn, customer_id, payload.model_dump(exclude_none=True))
    if not updated:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Customer '{customer_id}' not found.",
        )
    return updated


@router.delete("/{customer_id}")
def delete_customer(customer_id: str, conn: sqlite3.Connection = Depends(get_db)):
    if not models.delete_customer(conn, customer_id):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Customer '{customer_id}' not found.",
        )
    return {"deleted": True, "customer_id": customer_id}
