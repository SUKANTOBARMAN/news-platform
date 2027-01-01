"""Module 8 — পাবলিক প্ল্যান লিস্টিং (প্রাইসিং পেজের জন্য, লগইন ছাড়াই দেখা যায়)"""
from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_db
from app.models.billing import Plan
from app.schemas.billing import PlanOut

router = APIRouter()


@router.get("/plans", response_model=list[PlanOut])
def list_plans(db: Session = Depends(get_db)):
    stmt = select(Plan).where(Plan.is_active == True, Plan.is_public == True).order_by(Plan.sort_order)  # noqa: E712
    return list(db.scalars(stmt))