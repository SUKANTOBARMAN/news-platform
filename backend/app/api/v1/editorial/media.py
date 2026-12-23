"""
Module 4 — Digital Asset Management & AI
Role: editorial (মিডিয়া আপলোড সাধারণত সাংবাদিক/এডিটররাই করেন)
"""
import os
import uuid

from fastapi import APIRouter, Depends, HTTPException, UploadFile
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_db
from app.models.media import MediaAsset
from app.models.user import User
from app.schemas.media import MediaAssetOut, MediaAssetUpdate, FocalPointUpdateIn

router = APIRouter()

UPLOAD_DIR = "uploads"
ALLOWED_MIME_TYPES = {"image/jpeg", "image/png", "image/webp", "image/gif"}
MAX_FILE_SIZE = 10 * 1024 * 1024  # ১০ MB


@router.post("/upload", response_model=MediaAssetOut, status_code=201)
async def upload_media(
    file: UploadFile,
    alt_text: str | None = None,
    caption: str | None = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    আপাতত সরাসরি লোকাল ডিস্কে সেভ হয় -- প্রোডাকশনে S3 upload দিয়ে replace
    করতে হবে (দেখো models/media.py-এর নোট)।
    """
    if file.content_type not in ALLOWED_MIME_TYPES:
        raise HTTPException(status_code=400, detail=f"অসমর্থিত ফাইল টাইপ: {file.content_type}")

    content = await file.read()
    if len(content) > MAX_FILE_SIZE:
        raise HTTPException(status_code=400, detail="ফাইল সাইজ ১০ MB-এর বেশি")

    os.makedirs(UPLOAD_DIR, exist_ok=True)
    ext = os.path.splitext(file.filename or "")[1]
    unique_name = f"{uuid.uuid4().hex}{ext}"
    relative_path = os.path.join(UPLOAD_DIR, unique_name)

    with open(relative_path, "wb") as f:
        f.write(content)

    asset = MediaAsset(
        uploader_id=current_user.id,
        original_filename=file.filename or "unnamed",
        file_path=relative_path,
        mime_type=file.content_type,
        file_size=len(content),
        alt_text=alt_text,
        caption=caption,
        status="ready",
    )
    db.add(asset)
    db.commit()
    db.refresh(asset)
    return asset


@router.get("/{media_id}", response_model=MediaAssetOut)
def get_media(media_id: int, db: Session = Depends(get_db)):
    asset = db.scalar(select(MediaAsset).where(MediaAsset.id == media_id))
    if not asset:
        raise HTTPException(status_code=404, detail="মিডিয়া পাওয়া যায়নি")
    return asset


@router.get("/", response_model=list[MediaAssetOut])
def list_my_media(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    stmt = select(MediaAsset).where(MediaAsset.uploader_id == current_user.id).order_by(
        MediaAsset.created_at.desc()
    )
    return list(db.scalars(stmt))


@router.patch("/{media_id}", response_model=MediaAssetOut)
def update_media(media_id: int, payload: MediaAssetUpdate, db: Session = Depends(get_db)):
    asset = db.scalar(select(MediaAsset).where(MediaAsset.id == media_id))
    if not asset:
        raise HTTPException(status_code=404, detail="মিডিয়া পাওয়া যায়নি")

    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(asset, field, value)

    db.commit()
    db.refresh(asset)
    return asset


@router.delete("/{media_id}", status_code=204)
def delete_media(
    media_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    asset = db.scalar(select(MediaAsset).where(MediaAsset.id == media_id))
    if not asset:
        raise HTTPException(status_code=404, detail="মিডিয়া পাওয়া যায়নি")
    if asset.uploader_id != current_user.id:
        raise HTTPException(status_code=403, detail="শুধু নিজের আপলোড করা মিডিয়া ডিলিট করা যায়")

    if os.path.exists(asset.file_path):
        os.remove(asset.file_path)
    db.delete(asset)
    db.commit()

@router.patch("/{media_id}/focal-point", response_model=MediaAssetOut)
def update_focal_point(media_id: int, payload: FocalPointUpdateIn, db: Session = Depends(get_db)):
    if not (0 <= payload.focal_x <= 100) or not (0 <= payload.focal_y <= 100):
        raise HTTPException(status_code=400, detail="focal_x/focal_y অবশ্যই 0-100-এর মধ্যে হতে হবে")

    asset = db.scalar(select(MediaAsset).where(MediaAsset.id == media_id))
    if not asset:
        raise HTTPException(status_code=404, detail="মিডিয়া পাওয়া যায়নি")

    asset.focal_x = payload.focal_x
    asset.focal_y = payload.focal_y
    db.commit()
    db.refresh(asset)
    return asset