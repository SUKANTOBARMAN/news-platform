"""আর্টিকেলের ফিচার ইমেজ বসানোর একটাই জায়গা (ব্যাচ কুয়েরি, N+1 নেই)।

অগ্রাধিকার: Article.featured_image_id  →  (পুরনো ডেটার জন্য) SeoMetadata.featured_image_asset_id
"""
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.article import Article
from app.models.compliance import SeoMetadata
from app.models.media import MediaAsset


def _variant_urls(asset: MediaAsset) -> dict[str, str] | None:
    if not asset.variants:
        return None
    return {w: f"/{p}" for w, p in asset.variants.items()}


def attach_featured_images(db: Session, articles: list[Article], detail: bool = False) -> None:
    """প্রতিটি আর্টিকেলে featured_image_url/alt (+detail হলে caption/credit/focal/variants) বসায়।"""
    if not articles:
        return
    ids = [a.id for a in articles]
    seo_by_article = {
        s.seoable_id: s
        for s in db.scalars(select(SeoMetadata).where(SeoMetadata.seoable_type == "Article", SeoMetadata.seoable_id.in_(ids)))
    }
    asset_ids = {a.featured_image_id for a in articles if a.featured_image_id}
    asset_ids |= {s.featured_image_asset_id for s in seo_by_article.values() if s.featured_image_asset_id}
    assets = {m.id: m for m in db.scalars(select(MediaAsset).where(MediaAsset.id.in_(asset_ids)))} if asset_ids else {}

    for art in articles:
        seo = seo_by_article.get(art.id)
        aid = art.featured_image_id or (seo.featured_image_asset_id if seo else None)
        asset = assets.get(aid) if aid else None
        if not asset:
            continue
        art.featured_image_url = f"/{asset.file_path}"
        art.featured_image_alt = asset.alt_text
        if detail:
            art.featured_image_caption = art.featured_image_caption or asset.caption
            art.featured_image_focal_x = asset.focal_x
            art.featured_image_focal_y = asset.focal_y
            art.featured_image_variants = _variant_urls(asset)
            art.featured_image_width = asset.width
            art.featured_image_height = asset.height
