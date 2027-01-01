"""
Module 4 — Digital Asset Management & AI
Role: editorial (মিডিয়া আপলোড সাধারণত সাংবাদিক/এডিটররাই করেন)
"""
import os
import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, UploadFile
from sqlalchemy import String, cast, func, select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_db
from app.models.article import Article
from app.models.compliance import SeoMetadata
from app.models.media import MediaAsset
from app.utils.images import probe_and_make_variants
from app.utils.uploads import sniff_image_mime
from app.models.user import User
from app.schemas.media import MediaAssetOut, MediaAssetUpdate, FocalPointUpdateIn

router = APIRouter()

UPLOAD_DIR = "uploads"
ALLOWED_MIME_TYPES = {"image/jpeg", "image/png", "image/webp", "image/gif"}
MAX_FILE_SIZE = 10 * 1024 * 1024  # ১০ MB
_EXT = {"image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp", "image/gif": ".gif"}


@router.post("/upload", response_model=MediaAssetOut, status_code=201)
def upload_media(
    file: UploadFile,
    alt_text: str | None = None,
    caption: str | None = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    ছবি আপলোড (SYNC — থ্রেডপুলে চলে, ইভেন্ট লুপ আটকায় না)।
    নিরাপত্তা: ক্লায়েন্টের Content-Type/ফাইলনেম বিশ্বাস করা হয় না — বাইট দেখে ধরন চেনা হয় এবং
    এক্সটেনশন আমরাই বসাই (যাতে .html/.svg ঢুকিয়ে XSS করা না যায়)।
    প্রোডাকশনে S3 দিয়ে replace করতে হবে (দেখো models/media.py-এর নোট)।
    """
    if file.content_type not in ALLOWED_MIME_TYPES:
        raise HTTPException(status_code=400, detail=f"অসমর্থিত ফাইল টাইপ: {file.content_type}")

    content = file.file.read(MAX_FILE_SIZE + 1)
    if len(content) > MAX_FILE_SIZE:
        raise HTTPException(status_code=400, detail="ফাইল সাইজ ১০ MB-এর বেশি")
    real = sniff_image_mime(content[:16])
    if real is None or real not in ALLOWED_MIME_TYPES:
        raise HTTPException(status_code=400, detail="ফাইলটি আসল ছবি নয়")

    os.makedirs(UPLOAD_DIR, exist_ok=True)
    stem = uuid.uuid4().hex
    unique_name = f"{stem}{_EXT[real]}"
    relative_path = os.path.join(UPLOAD_DIR, unique_name).replace(os.sep, "/")

    with open(relative_path, "wb") as f:
        f.write(content)

    width, height, variants = probe_and_make_variants(content, UPLOAD_DIR, stem)

    asset = MediaAsset(
        uploader_id=current_user.id,
        original_filename=(file.filename or "unnamed")[:255],
        file_path=relative_path,
        mime_type=real,
        file_size=len(content),
        width=width,
        height=height,
        variants=variants,
        alt_text=alt_text,
        caption=caption,
        status="ready",
    )
    db.add(asset)
    db.commit()
    db.refresh(asset)
    return asset


def _usage(db: Session, asset: MediaAsset) -> list[dict]:
    """এই ছবি কোন কোন আর্টিকেলে ব্যবহার হচ্ছে (ফিচার ইমেজ / SEO / বডির ভেতরে)।"""
    found: dict[int, dict] = {}
    for a in db.scalars(select(Article).where(Article.featured_image_id == asset.id)):
        found[a.id] = {"article_id": a.id, "headline": a.headline, "status": a.status, "where": "ফিচার ইমেজ"}
    seo_ids = db.scalars(
        select(SeoMetadata.seoable_id).where(SeoMetadata.seoable_type == "Article", SeoMetadata.featured_image_asset_id == asset.id)
    ).all()
    if seo_ids:
        for a in db.scalars(select(Article).where(Article.id.in_(seo_ids))):
            found.setdefault(a.id, {"article_id": a.id, "headline": a.headline, "status": a.status, "where": "ফিচার ইমেজ"})
    # বডির ভেতরে ছবি (Tiptap JSON-এ ফাইলের পাথ থাকে)
    like = f"%{asset.file_path}%"
    for a in db.scalars(select(Article).where(cast(Article.rich_content, String).like(like)).limit(50)):
        found.setdefault(a.id, {"article_id": a.id, "headline": a.headline, "status": a.status, "where": "লেখার ভেতরে"})
    return list(found.values())


def _load_owned_or_desk(db: Session, media_id: int, user: User) -> MediaAsset:
    asset = db.scalar(select(MediaAsset).where(MediaAsset.id == media_id))
    if not asset:
        raise HTTPException(status_code=404, detail="মিডিয়া পাওয়া যায়নি")
    if asset.uploader_id != user.id and not user.has_permission("articles.edit_any"):
        raise HTTPException(status_code=403, detail="শুধু নিজের আপলোড করা মিডিয়া বদলানো যায়")
    return asset


@router.get("/{media_id}", response_model=MediaAssetOut)
def get_media(media_id: int, db: Session = Depends(get_db)):
    asset = db.scalar(select(MediaAsset).where(MediaAsset.id == media_id))
    if not asset:
        raise HTTPException(status_code=404, detail="মিডিয়া পাওয়া যায়নি")
    return asset


@router.get("/{media_id}/usage")
def media_usage(media_id: int, db: Session = Depends(get_db)):
    asset = db.scalar(select(MediaAsset).where(MediaAsset.id == media_id))
    if not asset:
        raise HTTPException(status_code=404, detail="মিডিয়া পাওয়া যায়নি")
    items = _usage(db, asset)
    return {"media_id": media_id, "count": len(items), "items": items}


@router.get("/", response_model=list[MediaAssetOut])
def list_my_media(
    scope: str = Query("mine", pattern="^(mine|all)$"),
    skip: int = Query(0, ge=0),
    limit: int = Query(60, ge=1, le=200),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """নিজের মিডিয়া; scope=all শুধু ডেস্ক-ভূমিকার জন্য (সবার আপলোড থেকে ছবি বাছতে)।"""
    stmt = select(MediaAsset)
    if not (scope == "all" and current_user.has_permission("articles.edit_any")):
        stmt = stmt.where(MediaAsset.uploader_id == current_user.id)
    return list(db.scalars(stmt.order_by(MediaAsset.created_at.desc()).offset(skip).limit(limit)))


@router.patch("/{media_id}", response_model=MediaAssetOut)
def update_media(
    media_id: int, payload: MediaAssetUpdate,
    current_user: User = Depends(get_current_user), db: Session = Depends(get_db),
):
    asset = _load_owned_or_desk(db, media_id, current_user)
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

    used = _usage(db, asset)
    if used:
        raise HTTPException(
            status_code=409,
            detail=f"এই ছবি {len(used)}টি আর্টিকেলে ব্যবহার হচ্ছে — আগে সেখান থেকে সরান",
        )

    for path in [asset.file_path, *(asset.variants or {}).values()]:
        if path and os.path.exists(path):
            os.remove(path)
    db.delete(asset)
    db.commit()


@router.patch("/{media_id}/focal-point", response_model=MediaAssetOut)
def update_focal_point(
    media_id: int, payload: FocalPointUpdateIn,
    current_user: User = Depends(get_current_user), db: Session = Depends(get_db),
):
    if not (0 <= payload.focal_x <= 100) or not (0 <= payload.focal_y <= 100):
        raise HTTPException(status_code=400, detail="focal_x/focal_y অবশ্যই 0-100-এর মধ্যে হতে হবে")
    asset = _load_owned_or_desk(db, media_id, current_user)
    asset.focal_x = payload.focal_x
    asset.focal_y = payload.focal_y
    db.commit()
    db.refresh(asset)
    return asset
