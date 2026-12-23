"""Module 13 — Ads, Commerce & Classifieds (অ্যাডমিন অংশ), Role: admin"""
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_db
from app.models.ads import AdCampaign, AdZone, ClassifiedCategory
from app.schemas.ads import (
    AdCampaignCreate, AdCampaignOut, AdZoneCreate, AdZoneOut,
    ClassifiedCategoryCreate, ClassifiedCategoryOut,
)

router = APIRouter()


@router.post("/zones", response_model=AdZoneOut, status_code=status.HTTP_201_CREATED)
def create_zone(payload: AdZoneCreate, db: Session = Depends(get_db)):
    existing = db.scalar(select(AdZone).where(AdZone.slug == payload.slug))
    if existing:
        raise HTTPException(status_code=400, detail="এই slug দিয়ে জোন আগে থেকেই আছে")

    zone = AdZone(**payload.model_dump())
    db.add(zone)
    db.commit()
    db.refresh(zone)
    return zone


@router.get("/zones", response_model=list[AdZoneOut])
def list_zones(db: Session = Depends(get_db)):
    return list(db.scalars(select(AdZone).where(AdZone.is_active == True)))  # noqa: E712


@router.post("/campaigns", response_model=AdCampaignOut, status_code=status.HTTP_201_CREATED)
def create_campaign(payload: AdCampaignCreate, db: Session = Depends(get_db)):
    zone = db.scalar(select(AdZone).where(AdZone.id == payload.ad_zone_id))
    if not zone:
        raise HTTPException(status_code=404, detail="জোন পাওয়া যায়নি")

    campaign = AdCampaign(**payload.model_dump())
    db.add(campaign)
    db.commit()
    db.refresh(campaign)
    return campaign


@router.get("/campaigns", response_model=list[AdCampaignOut])
def list_campaigns(db: Session = Depends(get_db)):
    return list(db.scalars(select(AdCampaign)))


@router.post("/campaigns/{campaign_id}/spend", response_model=AdCampaignOut)
def record_spend(campaign_id: int, amount: float, db: Session = Depends(get_db)):
    campaign = db.scalar(select(AdCampaign).where(AdCampaign.id == campaign_id))
    if not campaign:
        raise HTTPException(status_code=404, detail="ক্যাম্পেইন পাওয়া যায়নি")

    if campaign.total_budget and campaign.spent_amount + amount > campaign.total_budget:
        raise HTTPException(status_code=400, detail="বাজেট অতিক্রম হয়ে যাচ্ছে")

    campaign.spent_amount += amount
    db.commit()
    db.refresh(campaign)
    return campaign


@router.post("/classified-categories", response_model=ClassifiedCategoryOut, status_code=201)
def create_classified_category(payload: ClassifiedCategoryCreate, db: Session = Depends(get_db)):
    existing = db.scalar(select(ClassifiedCategory).where(ClassifiedCategory.slug == payload.slug))
    if existing:
        raise HTTPException(status_code=400, detail="এই slug দিয়ে ক্যাটাগরি আগে থেকেই আছে")

    category = ClassifiedCategory(**payload.model_dump())
    db.add(category)
    db.commit()
    db.refresh(category)
    return category