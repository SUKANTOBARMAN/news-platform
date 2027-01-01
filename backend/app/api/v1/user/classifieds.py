"""Module 13 — Ads, Commerce & Classifieds (ইউজার অংশ — নিজের বিজ্ঞাপন পোস্ট), Role: user"""
from fastapi import APIRouter, Depends, HTTPException, UploadFile
from sqlalchemy import select
from sqlalchemy.orm import Session

from datetime import datetime, timedelta, timezone

from app.api.crud import apply_update, get_or_404, soft_delete
from app.api.deps import get_current_user, get_db
from app.models.ads import ClassifiedAd, ClassifiedCategory
from app.models.user import User
from app.schemas.ads import ClassifiedAdCreate, ClassifiedAdOut, ClassifiedAdUpdate

from app.utils.uploads import IMAGE_TYPES, MAX_IMAGE_BYTES, save_upload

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


@router.post("/{ad_id}/cover", response_model=ClassifiedAdOut)
def upload_classified_cover(
    ad_id: int,
    file: UploadFile,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    ad = db.scalar(select(ClassifiedAd).where(ClassifiedAd.id == ad_id))
    if not ad:
        raise HTTPException(status_code=404, detail="বিজ্ঞাপন পাওয়া যায়নি")
    if ad.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="শুধু নিজের বিজ্ঞাপনে ছবি দেওয়া যায়")
    ad.cover_image_url = save_upload(file, "covers", IMAGE_TYPES, MAX_IMAGE_BYTES)
    db.commit()
    db.refresh(ad)
    return ad


# ── Phase 3: নিজের বিজ্ঞাপন — দেখা/এডিট/বিক্রিত/নবায়ন/মোছা ──


def _my_ad(db: Session, user: User, ad_id: int) -> ClassifiedAd:
    ad = get_or_404(db, ClassifiedAd, ad_id, "বিজ্ঞাপন পাওয়া যায়নি")
    if ad.user_id != user.id:
        raise HTTPException(status_code=403, detail="শুধু নিজের বিজ্ঞাপনে এই কাজ করা যায়")
    return ad


@router.get("/my/{ad_id}", response_model=ClassifiedAdOut)
def get_my_ad(ad_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return _my_ad(db, current_user, ad_id)


@router.patch("/{ad_id}", response_model=ClassifiedAdOut)
def update_my_ad(
    ad_id: int,
    payload: ClassifiedAdUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    ad = _my_ad(db, current_user, ad_id)
    if payload.category_id is not None:
        get_or_404(db, ClassifiedCategory, payload.category_id, "ক্যাটাগরি পাওয়া যায়নি")
    apply_update(ad, payload)
    db.commit()
    db.refresh(ad)
    return ad


@router.post("/{ad_id}/mark-sold", response_model=ClassifiedAdOut)
def mark_ad_sold(ad_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    ad = _my_ad(db, current_user, ad_id)
    ad.status = "sold"
    db.commit()
    db.refresh(ad)
    return ad


@router.post("/{ad_id}/renew", response_model=ClassifiedAdOut)
def renew_ad(ad_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """মেয়াদ আরও ৩০ দিন বাড়ায় এবং আবার সক্রিয় করে।"""
    ad = _my_ad(db, current_user, ad_id)
    now = datetime.now(timezone.utc).replace(tzinfo=None)
    base = ad.expires_at if ad.expires_at and ad.expires_at > now else now
    ad.expires_at = base + timedelta(days=30)
    if ad.status in ("expired", "sold", "closed"):
        ad.status = "active"
    db.commit()
    db.refresh(ad)
    return ad


@router.delete("/{ad_id}", status_code=204)
def delete_my_ad(ad_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    ad = _my_ad(db, current_user, ad_id)
    soft_delete(db, ad, current_user.id)
    db.commit()
