"""পাবলিক ছবি/ভিডিও গ্যালারি"""
from fastapi import APIRouter, Depends, HTTPException, Query, Request
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.cache_http import public_json
from app.api.deps import get_db
from app.models.homepage import Gallery
from app.schemas.homepage import GalleryOut
from app.services.homepage import gallery_out

router = APIRouter()


@router.get("/", response_model=list[GalleryOut])
def list_galleries(request: Request, kind: str | None = Query(None, pattern="^(photo|video)$"),
                   skip: int = Query(0, ge=0), limit: int = Query(12, ge=1, le=50), db: Session = Depends(get_db)):
    def build():
        stmt = select(Gallery).where(Gallery.status == "published")
        if kind:
            stmt = stmt.where(Gallery.kind == kind)
        stmt = stmt.order_by(Gallery.published_at.desc(), Gallery.id.desc()).offset(skip).limit(limit)
        return gallery_out(db, list(db.scalars(stmt)))
    return public_json(request, "galleries", build)


@router.get("/{slug}", response_model=GalleryOut)
def get_gallery(request: Request, slug: str, db: Session = Depends(get_db)):
    def build():
        g = db.scalar(select(Gallery).where(Gallery.slug == slug, Gallery.status == "published"))
        if not g:
            raise HTTPException(status_code=404, detail="গ্যালারি পাওয়া যায়নি")
        return gallery_out(db, [g], with_items=True)[0]
    return public_json(request, "gallery", build)
