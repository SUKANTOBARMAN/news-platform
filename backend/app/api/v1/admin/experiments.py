"""Module 17 — A/B Testing & Feature Flags, Role: admin"""
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_db
from app.models.experiments import FeatureFlag
from app.schemas.experiments import FeatureFlagCreate, FeatureFlagOut, FeatureFlagUpdate

router = APIRouter()


@router.post("/flags", response_model=FeatureFlagOut, status_code=status.HTTP_201_CREATED)
def create_flag(payload: FeatureFlagCreate, db: Session = Depends(get_db)):
    existing = db.scalar(select(FeatureFlag).where(FeatureFlag.name == payload.name))
    if existing:
        raise HTTPException(status_code=400, detail="এই নামে ফ্ল্যাগ আগে থেকেই আছে")

    flag = FeatureFlag(**payload.model_dump())
    db.add(flag)
    db.commit()
    db.refresh(flag)
    return flag


@router.get("/flags", response_model=list[FeatureFlagOut])
def list_flags(db: Session = Depends(get_db)):
    return list(db.scalars(select(FeatureFlag)))


@router.patch("/flags/{flag_id}", response_model=FeatureFlagOut)
def update_flag(flag_id: int, payload: FeatureFlagUpdate, db: Session = Depends(get_db)):
    flag = db.scalar(select(FeatureFlag).where(FeatureFlag.id == flag_id))
    if not flag:
        raise HTTPException(status_code=404, detail="ফ্ল্যাগ পাওয়া যায়নি")

    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(flag, field, value)

    db.commit()
    db.refresh(flag)
    return flag


@router.get("/flags/{flag_id}", response_model=FeatureFlagOut)
def get_flag(flag_id: int, db: Session = Depends(get_db)):
    flag = db.scalar(select(FeatureFlag).where(FeatureFlag.id == flag_id))
    if not flag:
        raise HTTPException(status_code=404, detail="ফ্ল্যাগ পাওয়া যায়নি")
    return flag


@router.delete("/flags/{flag_id}", status_code=204)
def delete_flag(flag_id: int, db: Session = Depends(get_db)):
    flag = db.scalar(select(FeatureFlag).where(FeatureFlag.id == flag_id))
    if not flag:
        raise HTTPException(status_code=404, detail="ফ্ল্যাগ পাওয়া যায়নি")
    db.delete(flag)
    db.commit()
