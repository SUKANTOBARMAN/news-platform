"""
Module 17 — পাবলিক ফ্ল্যাগ চেক (ফ্রন্টএন্ড বুট-টাইমে এটা কল করে কোন ফিচার
দেখাবে ঠিক করবে)।
"""
from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_db
from app.models.experiments import FeatureFlag
from app.schemas.experiments import FeatureFlagOut

router = APIRouter()


@router.get("/", response_model=list[FeatureFlagOut])
def list_enabled_flags(db: Session = Depends(get_db)):
    return list(db.scalars(select(FeatureFlag).where(FeatureFlag.is_enabled == True)))  # noqa: E712