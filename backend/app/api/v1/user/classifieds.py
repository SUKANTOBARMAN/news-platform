"""Module 13 — Ads, Commerce & Classifieds (ইউজার অংশ — নিজের বিজ্ঞাপন পোস্ট), Role: user"""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_db
from app.models.ads import ClassifiedAd, ClassifiedCategory
from app.models.user import User
from app.schemas.ads import ClassifiedAdCreate, ClassifiedAdOut

router = APIRouter()


@router.post("/", response_model=ClassifiedAdOut, status_code=201)
def create_classified_ad(
    payload: ClassifiedAdCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    category = db.scalar(select(ClassifiedCategory).where(ClassifiedCategory.id == payload.category_id))
    if not category:
        raise HTTPException(status_code=404, detail="ক্যাটাগরি পাওয়া যায়নি")

    ad = ClassifiedAd(**payload.model_dump(), user_id=current_user.id, status="active")
    db.add(ad)
    db.commit()
    db.refresh(ad)
    return ad


@router.get("/my", response_model=list[ClassifiedAdOut])
def list_my_ads(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    stmt = select(ClassifiedAd).where(ClassifiedAd.user_id == current_user.id)
    return list(db.scalars(stmt))