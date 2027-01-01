"""নতুন হোমপেজের ব্লক, ট্যাবসহ র‍্যাঙ্কিং, কলামিস্ট"""
from fastapi import APIRouter, Depends, HTTPException, Query, Request
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.cache_http import public_json
from app.api.deps import get_db
from app.models.article import Article
from app.models.homepage import Columnist
from app.services import homepage as svc

router = APIRouter()


@router.get("")
@router.get("/")
def home(request: Request, db: Session = Depends(get_db)):
    """হোমপেজের সব ব্লক এক রিকোয়েস্টে (অতিথির জন্য ক্যাশ হয়)।"""
    return public_json(request, "home", lambda: svc.build_home(db), ttl=60)


@router.get("/ranking")
def ranking(request: Request, tab: str = Query("read"), days: int = Query(7, ge=1, le=60),
            limit: int = Query(5, ge=1, le=20), db: Session = Depends(get_db)):
    def build():
        return svc._articles_out(db, svc.ranking(db, tab, days, limit))
    return public_json(request, "ranking", build)


@router.get("/columnists")
def columnists(request: Request, db: Session = Depends(get_db)):
    def build():
        rows = list(db.scalars(select(Columnist).where(Columnist.is_active.is_(True)).order_by(Columnist.name)))
        assets = svc._assets(db, {c.photo_media_id for c in rows})
        return [svc.columnist_out(c, assets) for c in rows]
    return public_json(request, "columnists", build)


@router.get("/columnists/{slug}")
def columnist_detail(request: Request, slug: str, limit: int = Query(10, ge=1, le=50), db: Session = Depends(get_db)):
    def build():
        c = db.scalar(select(Columnist).where(Columnist.slug == slug, Columnist.is_active.is_(True)))
        if not c:
            raise HTTPException(status_code=404, detail="কলামিস্ট পাওয়া যায়নি")
        arts = list(db.scalars(select(Article).where(Article.status == "published", Article.columnist_id == c.id)
                               .order_by(Article.published_at.desc()).limit(limit)))
        return {"columnist": svc.columnist_out(c, svc._assets(db, {c.photo_media_id})), "articles": svc._articles_out(db, arts)}
    return public_json(request, "columnist", build)
