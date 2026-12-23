"""Module 14 — Offline Circulation & Freelancers schema"""
from datetime import date

from pydantic import BaseModel


class ContractCreate(BaseModel):
    user_id: int
    payment_type: str
    rate_amount: float
    currency: str = "BDT"


class ContractOut(BaseModel):
    model_config = {"from_attributes": True}
    id: int
    user_id: int
    payment_type: str
    rate_amount: float
    currency: str
    is_active: bool


class InvoiceItemCreate(BaseModel):
    description: str
    quantity: float = 1.0
    unit: str = "article"
    rate: float


class InvoiceItemOut(BaseModel):
    model_config = {"from_attributes": True}
    id: int
    description: str
    quantity: float
    unit: str
    rate: float
    amount: float


class InvoiceCreate(BaseModel):
    user_id: int
    period_start: date
    period_end: date
    items: list[InvoiceItemCreate]


class InvoiceOut(BaseModel):
    model_config = {"from_attributes": True}
    id: int
    invoice_number: str
    period_start: date
    period_end: date
    total_amount: float
    status: str
    items: list[InvoiceItemOut] = []