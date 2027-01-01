"""নতুন হোমপেজ: লোকেশন বসানো, গ্যালারি/কলামিস্ট সিরিয়ালাইজ, র‍্যাঙ্কিং, এক-রিকোয়েস্ট হোম ব্লক।"""
from datetime import datetime, timedelta, timezone

from fastapi import HTTPException
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.models.article import Article
from app.models.homepage import (
    Columnist, Gallery, GalleryItem, GeoDistrict, GeoDivision, GeoUpazila, HomeSlot,
)
from app.models.media import MediaAsset
from app.models.taxonomy import Category, Topic
from app.schemas.article import ArticleListOut
from app.schemas.homepage import ColumnistOut
from app.services import headline_test as _ht
from app.services.article_media import attach_featured_images

ZONE_LIMITS = {"lead": 1, "left": 6, "mid": 8, "right": 4}
RANK_TABS = ("read", "discussed", "good_news")
GEO_KEYS = ("division_id", "district_id", "upazila_id")


def _now() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


# ── লোকেশন ──
def apply_geo(db: Session, data: dict) -> None:
    """data-তে geo কী থাকলে: সবচেয়ে নির্দিষ্ট স্তর ধরে ওপরের স্তর নিজে বসায়; অন্য স্তর মুছে দেয়।
    কোনো geo কী না থাকলে কিছুই করে না (আংশিক আপডেট নিরাপদ)।"""
    if not any(k in data for k in GEO_KEYS):
        return
    up_id, dist_id, div_id = data.get("upazila_id"), data.get("district_id"), data.get("division_id")
    div = dist = up = None
    if up_id:
        up = db.get(GeoUpazila, up_id)
        if not up:
            raise HTTPException(status_code=404, detail="উপজেলা পাওয়া যায়নি")
        dist = db.get(GeoDistrict, up.district_id)
        div = db.get(GeoDivision, dist.division_id)
    elif dist_id:
        dist = db.get(GeoDistrict, dist_id)
        if not dist:
            raise HTTPException(status_code=404, detail="জেলা পাওয়া যায়নি")
        div = db.get(GeoDivision, dist.division_id)
    elif div_id:
        div = db.get(GeoDivision, div_id)
        if not div:
            raise HTTPException(status_code=404, detail="বিভাগ পাওয়া যায়নি")
    data["division_id"] = div.id if div else None
    data["district_id"] = dist.id if dist else None
    data["upazila_id"] = up.id if up else None


def check_columnist(db: Session, data: dict) -> None:
    cid = data.get("columnist_id")
    if cid and not db.get(Columnist, cid):
        raise HTTPException(status_code=404, detail="কলামিস্ট পাওয়া যায়নি")


# ── মিডিয়া URL ──
def _assets(db: Session, ids: set[int]) -> dict[int, MediaAsset]:
    ids = {i for i in ids if i}
    if not ids:
        return {}
    return {m.id: m for m in db.scalars(select(MediaAsset).where(MediaAsset.id.in_(ids)))}


def _url(asset: MediaAsset | None) -> str | None:
    return f"/{asset.file_path}" if asset else None


def columnist_out(c: Columnist, assets: dict[int, MediaAsset]) -> dict:
    return ColumnistOut(id=c.id, name=c.name, slug=c.slug, bio=c.bio, is_active=c.is_active,
                        photo_url=_url(assets.get(c.photo_media_id))).model_dump()


def gallery_out(db: Session, galleries: list[Gallery], *, with_items: bool = False, item_limit: int | None = None) -> list[dict]:
    if not galleries:
        return []
    gids = [g.id for g in galleries]
    counts = dict(db.execute(select(GalleryItem.gallery_id, func.count(GalleryItem.id))
                             .where(GalleryItem.gallery_id.in_(gids)).group_by(GalleryItem.gallery_id)).all())
    items_by: dict[int, list[GalleryItem]] = {g: [] for g in gids}
    if with_items:
        stmt = select(GalleryItem).where(GalleryItem.gallery_id.in_(gids)).order_by(GalleryItem.sort_order, GalleryItem.id)
        for it in db.scalars(stmt):
            if item_limit is None or len(items_by[it.gallery_id]) < item_limit:
                items_by[it.gallery_id].append(it)
    media_ids = {g.cover_media_id for g in galleries} | {i.media_id for v in items_by.values() for i in v}
    assets = _assets(db, media_ids)
    out = []
    for g in galleries:
        row = {
            "id": g.id, "kind": g.kind, "title": g.title, "slug": g.slug, "description": g.description,
            "status": g.status, "is_featured": g.is_featured, "published_at": g.published_at,
            "item_count": counts.get(g.id, 0), "cover_url": _url(assets.get(g.cover_media_id)),
        }
        if with_items:
            row["items"] = [{"id": i.id, "media_id": i.media_id, "url": _url(assets.get(i.media_id)), "video_url": i.video_url,
                             "caption": i.caption, "credit": i.credit, "sort_order": i.sort_order} for i in items_by[g.id]]
            if not row["cover_url"] and row["items"]:
                row["cover_url"] = next((i["url"] for i in row["items"] if i["url"]), None)
        out.append(row)
    return out


# ── খবরের তালিকা (পাবলিক ফরম্যাটে) ──
def _articles_out(db: Session, articles: list[Article]) -> list[dict]:
    attach_featured_images(db, articles)
    _ht.attach(db, articles)
    return [ArticleListOut.model_validate(a).model_dump(mode="json") for a in articles]


def ranking(db: Session, tab: str, days: int = 7, limit: int = 5) -> list[Article]:
    if tab not in RANK_TABS:
        raise HTTPException(status_code=422, detail="ট্যাব: read | discussed | good_news")
    since = _now() - timedelta(days=days)
    stmt = select(Article).where(Article.status == "published", Article.published_at >= since)
    if tab == "read":
        stmt = stmt.order_by(Article.view_count.desc(), Article.published_at.desc())
    elif tab == "discussed":
        stmt = stmt.where(Article.comment_count > 0).order_by(Article.comment_count.desc(), Article.published_at.desc())
    else:
        stmt = stmt.where(Article.is_good_news.is_(True)).order_by(Article.published_at.desc())
    return list(db.scalars(stmt.limit(limit)))


def _slots_by_zone(db: Session) -> dict[str, list[Article]]:
    now = _now()
    rows = db.execute(
        select(HomeSlot, Article).join(Article, Article.id == HomeSlot.article_id)
        .where(Article.status == "published", or_(HomeSlot.pinned_until.is_(None), HomeSlot.pinned_until > now))
        .order_by(HomeSlot.zone, HomeSlot.position, HomeSlot.id)
    ).all()
    out: dict[str, list[Article]] = {z: [] for z in ZONE_LIMITS}
    for slot, art in rows:
        if slot.zone in out:
            out[slot.zone].append(art)
    return out


def build_home(db: Session) -> dict:
    """হোমপেজের সব ব্লক এক কলে। স্লটে বসানো খবর আগে; জোন ফাঁকা থাকলে সর্বশেষ প্রকাশিত খবরে ভরে।"""
    pool = list(db.scalars(select(Article).where(Article.status == "published").order_by(Article.published_at.desc()).limit(80)))
    slots = _slots_by_zone(db)
    used: set[int] = set()
    zones: dict[str, list[Article]] = {}
    for zone in ("lead", "left", "mid", "right"):  # ক্রম গুরুত্বপূর্ণ: লিড আগে
        picked: list[Article] = []
        for a in slots[zone]:
            if a.id not in used and len(picked) < ZONE_LIMITS[zone]:
                picked.append(a)
                used.add(a.id)
        zones[zone] = picked
    for zone in ("lead", "left", "mid", "right"):
        for a in pool:
            if len(zones[zone]) >= ZONE_LIMITS[zone]:
                break
            if a.id not in used:
                zones[zone].append(a)
                used.add(a.id)

    latest = pool[:8]
    tabs = {t: ranking(db, t) for t in RANK_TABS}

    sections = []
    cats = list(db.scalars(select(Category).where(Category.show_on_homepage.is_(True)).order_by(Category.sort_order, Category.id)))
    for c in cats:
        from app.api.v1.public.articles import _category_with_descendant_ids
        ids = _category_with_descendant_ids(db, c.id)
        items = list(db.scalars(select(Article).where(Article.status == "published", Article.primary_category_id.in_(ids), Article.id.notin_(used))
                                .order_by(Article.published_at.desc()).limit(5)))
        if items:
            sections.append({"category": {"id": c.id, "name": c.name, "slug": c.slug, "color_hex": c.color_hex}, "items": items})

    opinion_rows = list(db.scalars(select(Article).where(Article.status == "published", Article.columnist_id.isnot(None))
                                   .order_by(Article.published_at.desc()).limit(5)))
    col_ids = {a.columnist_id for a in opinion_rows}
    cols = {c.id: c for c in db.scalars(select(Columnist).where(Columnist.id.in_(col_ids)))} if col_ids else {}
    col_assets = _assets(db, {c.photo_media_id for c in cols.values()})

    topics = list(db.scalars(select(Topic).where(Topic.is_trending.is_(True), Topic.is_active.is_(True)).order_by(Topic.id.desc()).limit(12)))

    photo = list(db.scalars(select(Gallery).where(Gallery.status == "published", Gallery.kind == "photo")
                            .order_by(Gallery.is_featured.desc(), Gallery.published_at.desc()).limit(5)))
    video = list(db.scalars(select(Gallery).where(Gallery.status == "published", Gallery.kind == "video")
                            .order_by(Gallery.is_featured.desc(), Gallery.published_at.desc()).limit(6)))

    # এক ব্যাচে সব আর্টিকেল সিরিয়ালাইজ (featured image/A-B attach একবার)
    every: dict[int, Article] = {}
    for a in [x for z in zones.values() for x in z] + latest + [x for t in tabs.values() for x in t] + opinion_rows + [x for s in sections for x in s["items"]]:
        every[a.id] = a
    serial = {d["id"]: d for d in _articles_out(db, list(every.values()))}
    pick = lambda arts: [serial[a.id] for a in arts]  # noqa: E731

    opinion = []
    for a in opinion_rows:
        col = cols.get(a.columnist_id)
        opinion.append({"article": serial[a.id], "columnist": columnist_out(col, col_assets) if col else None})

    return {
        "generated_at": _now().isoformat(),
        "lead": pick(zones["lead"])[0] if zones["lead"] else None,
        "left": pick(zones["left"]),
        "mid": pick(zones["mid"]),
        "right": pick(zones["right"]),
        "latest": pick(latest),
        "ranking": {t: pick(v) for t, v in tabs.items()},
        "topics": [{"id": t.id, "name": t.name, "slug": t.slug} for t in topics],
        "sections": [{"category": s["category"], "items": pick(s["items"])} for s in sections],
        "opinion": opinion,
        "photo_galleries": gallery_out(db, photo, with_items=True, item_limit=10),
        "video_galleries": gallery_out(db, video, with_items=True, item_limit=1),
    }
