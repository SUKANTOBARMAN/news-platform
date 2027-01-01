"""সম্পাদকীয়: লোকেশন, গ্যালারি, হোম-স্লট, কলামিস্ট ব্যবস্থাপনা (সব SYNC)"""
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_db, require_permission
from app.core import cache
from app.models.article import Article
from app.models.homepage import (
    Columnist, Gallery, GalleryItem, GeoDistrict, GeoDivision, GeoUpazila, HomeSlot,
)
from app.models.media import MediaAsset
from app.models.user import User
from app.schemas.homepage import (
    ColumnistIn, ColumnistUpdate, DistrictOut, GalleryIn, GalleryOut, GalleryUpdate, GeoIn, GeoOut,
    SlotsIn, UpazilaBulkIn, UpazilaOut,
)
from app.services import homepage as svc

geo_router = APIRouter(dependencies=[Depends(require_permission("homepage.manage"))])
gallery_router = APIRouter(dependencies=[Depends(require_permission("multimedia.manage"))])
slots_router = APIRouter(dependencies=[Depends(require_permission("homepage.manage"))])
columnist_router = APIRouter(dependencies=[Depends(require_permission("homepage.manage"))])


def _now() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


def _need(db: Session, model, pk, msg: str):
    obj = db.get(model, pk)
    if not obj:
        raise HTTPException(status_code=404, detail=msg)
    return obj


# ───────── লোকেশন ─────────
@geo_router.post("/divisions", response_model=GeoOut, status_code=201)
def create_division(payload: GeoIn, db: Session = Depends(get_db)):
    if db.scalar(select(GeoDivision.id).where(GeoDivision.slug == payload.slug)):
        raise HTTPException(status_code=400, detail="এই slug আগে থেকেই আছে")
    row = GeoDivision(**payload.model_dump())
    db.add(row); db.commit(); db.refresh(row); cache.bump_epoch()
    return row


@geo_router.post("/divisions/{division_id}/districts", response_model=DistrictOut, status_code=201)
def create_district(division_id: int, payload: GeoIn, db: Session = Depends(get_db)):
    _need(db, GeoDivision, division_id, "বিভাগ পাওয়া যায়নি")
    if db.scalar(select(GeoDistrict.id).where(GeoDistrict.slug == payload.slug)):
        raise HTTPException(status_code=400, detail="এই slug আগে থেকেই আছে")
    row = GeoDistrict(division_id=division_id, **payload.model_dump())
    db.add(row); db.commit(); db.refresh(row); cache.bump_epoch()
    return row


@geo_router.post("/districts/{district_id}/upazilas", response_model=list[UpazilaOut], status_code=201)
def bulk_upazilas(district_id: int, payload: UpazilaBulkIn, db: Session = Depends(get_db)):
    """নামের তালিকা দিলে উপজেলা যোগ হয়; আগে থাকা নাম বাদ (idempotent)।"""
    _need(db, GeoDistrict, district_id, "জেলা পাওয়া যায়নি")
    have = {s for s in db.scalars(select(GeoUpazila.slug).where(GeoUpazila.district_id == district_id))}
    added = []
    for raw in payload.names:
        name = raw.strip()
        slug = name.replace(" ", "-")
        if not name or slug in have:
            continue
        row = GeoUpazila(district_id=district_id, name=name, slug=slug)
        db.add(row); have.add(slug); added.append(row)
    db.commit()
    for r in added:
        db.refresh(r)
    cache.bump_epoch()
    return added


@geo_router.delete("/upazilas/{upazila_id}", status_code=204)
def delete_upazila(upazila_id: int, db: Session = Depends(get_db)):
    db.delete(_need(db, GeoUpazila, upazila_id, "উপজেলা পাওয়া যায়নি"))
    db.commit(); cache.bump_epoch()


# ───────── গ্যালারি ─────────
def _replace_items(db: Session, gallery: Gallery, items) -> None:
    for it in items:
        if it.media_id and not db.get(MediaAsset, it.media_id):
            raise HTTPException(status_code=404, detail=f"মিডিয়া {it.media_id} পাওয়া যায়নি")
        if gallery.kind == "photo" and not it.media_id:
            raise HTTPException(status_code=422, detail="ছবির গ্যালারির প্রতিটি আইটেমে media_id লাগবে")
        if gallery.kind == "video" and not (it.video_url or it.media_id):
            raise HTTPException(status_code=422, detail="ভিডিও আইটেমে video_url লাগবে")
        if it.video_url and not it.video_url.lower().startswith(("https://", "http://")):
            raise HTTPException(status_code=422, detail="video_url অবশ্যই http(s) লিংক হতে হবে")
    for old in db.scalars(select(GalleryItem).where(GalleryItem.gallery_id == gallery.id)):
        db.delete(old)
    db.flush()
    for i, it in enumerate(items):
        db.add(GalleryItem(gallery_id=gallery.id, sort_order=i, **it.model_dump()))


@gallery_router.get("/", response_model=list[GalleryOut])
def list_galleries_admin(kind: str | None = None, db: Session = Depends(get_db)):
    stmt = select(Gallery).order_by(Gallery.id.desc())
    if kind:
        stmt = stmt.where(Gallery.kind == kind)
    return svc.gallery_out(db, list(db.scalars(stmt.limit(200))))


@gallery_router.post("/", response_model=GalleryOut, status_code=201)
def create_gallery(payload: GalleryIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if db.scalar(select(Gallery.id).where(Gallery.slug == payload.slug)):
        raise HTTPException(status_code=400, detail="এই slug আগে থেকেই আছে")
    if payload.cover_media_id and not db.get(MediaAsset, payload.cover_media_id):
        raise HTTPException(status_code=404, detail="কভার মিডিয়া পাওয়া যায়নি")
    data = payload.model_dump(exclude={"items"})
    g = Gallery(**data, created_by=user.id)
    db.add(g); db.flush()
    _replace_items(db, g, payload.items)
    db.commit(); db.refresh(g)
    return svc.gallery_out(db, [g], with_items=True)[0]


@gallery_router.get("/{gallery_id}", response_model=GalleryOut)
def get_gallery_admin(gallery_id: int, db: Session = Depends(get_db)):
    return svc.gallery_out(db, [_need(db, Gallery, gallery_id, "গ্যালারি পাওয়া যায়নি")], with_items=True)[0]


@gallery_router.patch("/{gallery_id}", response_model=GalleryOut)
def update_gallery(gallery_id: int, payload: GalleryUpdate, db: Session = Depends(get_db)):
    g = _need(db, Gallery, gallery_id, "গ্যালারি পাওয়া যায়নি")
    data = payload.model_dump(exclude_unset=True)
    items = data.pop("items", None)
    if data.get("slug") and data["slug"] != g.slug and db.scalar(select(Gallery.id).where(Gallery.slug == data["slug"])):
        raise HTTPException(status_code=400, detail="এই slug আগে থেকেই আছে")
    if data.get("cover_media_id") and not db.get(MediaAsset, data["cover_media_id"]):
        raise HTTPException(status_code=404, detail="কভার মিডিয়া পাওয়া যায়নি")
    if data.get("status") == "published" and not g.published_at:
        g.published_at = _now()
    for k, v in data.items():
        setattr(g, k, v)
    if items is not None:
        from app.schemas.homepage import GalleryItemIn
        _replace_items(db, g, [GalleryItemIn(**i) for i in items])
    db.flush()  # সেশনে autoflush বন্ধ — গণনার আগে আইটেম লিখে নিতে হয়
    if g.status == "published" and not db.scalar(select(func.count(GalleryItem.id)).where(GalleryItem.gallery_id == g.id)):
        db.rollback()
        raise HTTPException(status_code=400, detail="খালি গ্যালারি প্রকাশ করা যায় না")
    db.commit(); cache.bump_epoch()
    return svc.gallery_out(db, [g], with_items=True)[0]


@gallery_router.delete("/{gallery_id}", status_code=204)
def delete_gallery(gallery_id: int, db: Session = Depends(get_db)):
    db.delete(_need(db, Gallery, gallery_id, "গ্যালারি পাওয়া যায়নি"))
    db.commit(); cache.bump_epoch()


# ───────── হোম-স্লট ─────────
@slots_router.get("/")
def get_slots(db: Session = Depends(get_db)):
    rows = db.execute(select(HomeSlot, Article.headline, Article.status).join(Article, Article.id == HomeSlot.article_id)
                      .order_by(HomeSlot.zone, HomeSlot.position)).all()
    out: dict[str, list] = {z: [] for z in svc.ZONE_LIMITS}
    for slot, headline, status in rows:
        out.setdefault(slot.zone, []).append({"id": slot.id, "article_id": slot.article_id, "headline": headline, "status": status,
                                              "position": slot.position, "pinned_until": slot.pinned_until})
    return {"limits": svc.ZONE_LIMITS, "zones": out}


@slots_router.put("/{zone}")
def put_slots(zone: str, payload: SlotsIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """জোনের পুরো তালিকা প্রতিস্থাপন। ক্রম = তালিকার ক্রম। শুধু প্রকাশিত খবর বসানো যায়।"""
    if zone not in svc.ZONE_LIMITS:
        raise HTTPException(status_code=404, detail="জোন: " + ", ".join(svc.ZONE_LIMITS))
    if len(payload.items) > svc.ZONE_LIMITS[zone]:
        raise HTTPException(status_code=400, detail=f"এই জোনে সর্বোচ্চ {svc.ZONE_LIMITS[zone]}টি খবর")
    ids = [i.article_id for i in payload.items]
    if len(set(ids)) != len(ids):
        raise HTTPException(status_code=400, detail="একই খবর দুইবার দেওয়া যাবে না")
    for aid in ids:
        a = db.get(Article, aid)
        if not a:
            raise HTTPException(status_code=404, detail=f"আর্টিকেল {aid} পাওয়া যায়নি")
        if a.status != "published":
            raise HTTPException(status_code=400, detail=f"আর্টিকেল {aid} প্রকাশিত নয়")
    for old in db.scalars(select(HomeSlot).where(HomeSlot.zone == zone)):
        db.delete(old)
    db.flush()
    for pos, it in enumerate(payload.items):
        db.add(HomeSlot(zone=zone, article_id=it.article_id, position=pos, pinned_until=it.pinned_until, created_by=user.id))
    db.commit(); cache.bump_epoch()
    return get_slots(db)


# ───────── কলামিস্ট ─────────
@columnist_router.get("/")
def list_columnists(db: Session = Depends(get_db)):
    rows = list(db.scalars(select(Columnist).order_by(Columnist.name)))
    assets = svc._assets(db, {c.photo_media_id for c in rows})
    return [svc.columnist_out(c, assets) for c in rows]


@columnist_router.post("/", status_code=201)
def create_columnist(payload: ColumnistIn, db: Session = Depends(get_db)):
    if db.scalar(select(Columnist.id).where(Columnist.slug == payload.slug)):
        raise HTTPException(status_code=400, detail="এই slug আগে থেকেই আছে")
    if payload.photo_media_id and not db.get(MediaAsset, payload.photo_media_id):
        raise HTTPException(status_code=404, detail="ছবি (মিডিয়া) পাওয়া যায়নি")
    c = Columnist(**payload.model_dump())
    db.add(c); db.commit(); db.refresh(c); cache.bump_epoch()
    return svc.columnist_out(c, svc._assets(db, {c.photo_media_id}))


@columnist_router.patch("/{columnist_id}")
def update_columnist(columnist_id: int, payload: ColumnistUpdate, db: Session = Depends(get_db)):
    c = _need(db, Columnist, columnist_id, "কলামিস্ট পাওয়া যায়নি")
    data = payload.model_dump(exclude_unset=True)
    if data.get("slug") and data["slug"] != c.slug and db.scalar(select(Columnist.id).where(Columnist.slug == data["slug"])):
        raise HTTPException(status_code=400, detail="এই slug আগে থেকেই আছে")
    if data.get("photo_media_id") and not db.get(MediaAsset, data["photo_media_id"]):
        raise HTTPException(status_code=404, detail="ছবি (মিডিয়া) পাওয়া যায়নি")
    for k, v in data.items():
        setattr(c, k, v)
    db.commit(); cache.bump_epoch()
    return svc.columnist_out(c, svc._assets(db, {c.photo_media_id}))


@columnist_router.delete("/{columnist_id}", status_code=204)
def delete_columnist(columnist_id: int, db: Session = Depends(get_db)):
    db.delete(_need(db, Columnist, columnist_id, "কলামিস্ট পাওয়া যায়নি"))
    db.commit(); cache.bump_epoch()
