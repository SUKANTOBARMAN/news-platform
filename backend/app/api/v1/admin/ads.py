"""Module 13 — Ads, Commerce & Classifieds (অ্যাডমিন অংশ), Role: admin"""
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.crud import apply_update, block_if_used, count_refs, ensure_unique, get_or_404
from app.api.deps import get_db
from app.models.ads import AdCampaign, AdZone, ClassifiedAd, ClassifiedCategory
from app.schemas.ads import (
    AdCampaignCreate, AdCampaignOut, AdZoneCreate, AdZoneOut,
    AdCampaignUpdate, AdZoneUpdate, ClassifiedCategoryUpdate,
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


# ── Phase 3: Update / Delete ──


@router.get("/zones/all", response_model=list[AdZoneOut])
def list_all_zones(db: Session = Depends(get_db)):
    """নিষ্ক্রিয়সহ সব জোন (অ্যাডমিন ম্যানেজমেন্টের জন্য)।"""
    return list(db.scalars(select(AdZone).order_by(AdZone.id)))


@router.patch("/zones/{zone_id}", response_model=AdZoneOut)
def update_zone(zone_id: int, payload: AdZoneUpdate, db: Session = Depends(get_db)):
    zone = get_or_404(db, AdZone, zone_id, "জোন পাওয়া যায়নি")
    if payload.slug is not None:
        ensure_unique(db, AdZone, "slug", payload.slug, zone.id, "এই slug দিয়ে জোন আগে থেকেই আছে")
    apply_update(zone, payload)
    db.commit()
    db.refresh(zone)
    return zone


@router.delete("/zones/{zone_id}", status_code=204)
def delete_zone(zone_id: int, db: Session = Depends(get_db)):
    zone = get_or_404(db, AdZone, zone_id, "জোন পাওয়া যায়নি")
    block_if_used(count_refs(db, AdCampaign, "ad_zone_id", zone.id), "এই জোনে ক্যাম্পেইন আছে — আগে সরান বা জোন নিষ্ক্রিয় করুন")
    db.delete(zone)
    db.commit()


@router.get("/campaigns/{campaign_id}", response_model=AdCampaignOut)
def get_campaign(campaign_id: int, db: Session = Depends(get_db)):
    return get_or_404(db, AdCampaign, campaign_id, "ক্যাম্পেইন পাওয়া যায়নি")


@router.patch("/campaigns/{campaign_id}", response_model=AdCampaignOut)
def update_campaign(campaign_id: int, payload: AdCampaignUpdate, db: Session = Depends(get_db)):
    c = get_or_404(db, AdCampaign, campaign_id, "ক্যাম্পেইন পাওয়া যায়নি")
    if payload.ad_zone_id is not None:
        get_or_404(db, AdZone, payload.ad_zone_id, "জোন পাওয়া যায়নি")
    apply_update(c, payload)
    if c.end_date < c.start_date:
        raise HTTPException(status_code=400, detail="শেষ তারিখ শুরুর আগে হতে পারে না")
    if c.total_budget is not None and c.spent_amount > c.total_budget:
        raise HTTPException(status_code=400, detail="বাজেট ইতিমধ্যে খরচের চেয়ে কম হতে পারে না")
    db.commit()
    db.refresh(c)
    return c


@router.post("/campaigns/{campaign_id}/pause", response_model=AdCampaignOut)
def pause_campaign(campaign_id: int, db: Session = Depends(get_db)):
    c = get_or_404(db, AdCampaign, campaign_id, "ক্যাম্পেইন পাওয়া যায়নি")
    c.is_active = False
    db.commit()
    db.refresh(c)
    return c


@router.post("/campaigns/{campaign_id}/resume", response_model=AdCampaignOut)
def resume_campaign(campaign_id: int, db: Session = Depends(get_db)):
    c = get_or_404(db, AdCampaign, campaign_id, "ক্যাম্পেইন পাওয়া যায়নি")
    c.is_active = True
    db.commit()
    db.refresh(c)
    return c


@router.delete("/campaigns/{campaign_id}", status_code=204)
def delete_campaign(campaign_id: int, db: Session = Depends(get_db)):
    c = get_or_404(db, AdCampaign, campaign_id, "ক্যাম্পেইন পাওয়া যায়নি")
    block_if_used(1 if c.spent_amount > 0 else 0, "খরচ হয়েছে এমন ক্যাম্পেইন মোছা যায় না — বিরতি দিন")
    db.delete(c)
    db.commit()


@router.get("/classified-categories", response_model=list[ClassifiedCategoryOut])
def list_classified_categories(db: Session = Depends(get_db)):
    return list(db.scalars(select(ClassifiedCategory).order_by(ClassifiedCategory.id)))


@router.get("/classified-categories/{cat_id}", response_model=ClassifiedCategoryOut)
def get_classified_category(cat_id: int, db: Session = Depends(get_db)):
    return get_or_404(db, ClassifiedCategory, cat_id, "ক্যাটাগরি পাওয়া যায়নি")


@router.patch("/classified-categories/{cat_id}", response_model=ClassifiedCategoryOut)
def update_classified_category(cat_id: int, payload: ClassifiedCategoryUpdate, db: Session = Depends(get_db)):
    cat = get_or_404(db, ClassifiedCategory, cat_id, "ক্যাটাগরি পাওয়া যায়নি")
    if payload.slug is not None:
        ensure_unique(db, ClassifiedCategory, "slug", payload.slug, cat.id, "এই slug দিয়ে ক্যাটাগরি আগে থেকেই আছে")
    if payload.parent_id is not None:
        if payload.parent_id == cat.id:
            raise HTTPException(status_code=400, detail="নিজেই নিজের প্যারেন্ট হতে পারে না")
        get_or_404(db, ClassifiedCategory, payload.parent_id, "প্যারেন্ট পাওয়া যায়নি")
    apply_update(cat, payload)
    db.commit()
    db.refresh(cat)
    return cat


@router.delete("/classified-categories/{cat_id}", status_code=204)
def delete_classified_category(cat_id: int, db: Session = Depends(get_db)):
    cat = get_or_404(db, ClassifiedCategory, cat_id, "ক্যাটাগরি পাওয়া যায়নি")
    used = count_refs(db, ClassifiedAd, "category_id", cat.id) + count_refs(db, ClassifiedCategory, "parent_id", cat.id)
    block_if_used(used, "এই ক্যাটাগরিতে বিজ্ঞাপন বা সাব-ক্যাটাগরি আছে")
    db.delete(cat)
    db.commit()
