"""Module 13 — Ads, Commerce & Classifieds (পাবলিক ব্রাউজ), Role: public"""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_db
from app.models.ads import ClassifiedAd, ClassifiedCategory
from app.schemas.ads import ClassifiedAdOut, ClassifiedCategoryOut

router = APIRouter()


@router.get("/categories", response_model=list[ClassifiedCategoryOut])
def list_categories(db: Session = Depends(get_db)):
    return list(db.scalars(select(ClassifiedCategory).where(ClassifiedCategory.is_active == True)))  # noqa: E712


@router.get("/", response_model=list[ClassifiedAdOut])
def list_ads(category_id: int | None = None, db: Session = Depends(get_db)):
    stmt = select(ClassifiedAd).where(ClassifiedAd.status == "active")
    if category_id:
        stmt = stmt.where(ClassifiedAd.category_id == category_id)
    stmt = stmt.order_by(ClassifiedAd.created_at.desc())
    return list(db.scalars(stmt))


@router.get("/{ad_id}", response_model=ClassifiedAdOut)
def get_ad(ad_id: int, db: Session = Depends(get_db)):
    ad = db.scalar(select(ClassifiedAd).where(ClassifiedAd.id == ad_id, ClassifiedAd.status == "active"))
    if not ad:
        raise HTTPException(status_code=404, detail="বিজ্ঞাপন পাওয়া যায়নি")
    ad.views_count += 1
    db.commit()
    db.refresh(ad)
    return ad