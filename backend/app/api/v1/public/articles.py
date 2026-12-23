"""Module 6+10 — আর্টিকেল রিড + পেওয়াল মিটারিং, Role: public"""
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from app.api.deps import get_current_user_optional, get_db
from app.models.article import Article, ArticleRelated
from app.models.analytics import ReadHistory
from app.models.billing import UserEntitlement
from app.models.compliance import SeoMetadata
from app.models.engagement import Comment
from app.models.institution import Institution
from app.models.media import MediaAsset
from app.models.multimedia import AudioArticle
from app.models.taxonomy import Category
from app.models.user import User
from app.schemas.article import ArticleListOut, ArticleOut
from app.schemas.engagement import CommentOut
from app.schemas.multimedia import AudioArticleOut
from app.services.paywall import evaluate_access, truncate_rich_content


router = APIRouter()

FREE_ARTICLES_PER_MONTH = 3  # কোনো এন্টাইটেলমেন্ট না থাকা লগইন-করা ইউজারের জন্য ডিফল্ট সীমা


def _utcnow() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


def _month_start() -> datetime:
    now = _utcnow()
    return now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)


def _category_with_descendant_ids(db: Session, category_id: int) -> list[int]:
    """একটা ক্যাটাগরি + তার সব সাব-ক্যাটাগরির (যেকোনো গভীরতা) ID। parent_id ধরে নিচে নামে,
    তাই materialized_path-এর ফরম্যাটের উপর নির্ভর করে না।"""
    ids = [category_id]
    frontier = [category_id]
    while frontier:
        children = [
            cid
            for cid in db.scalars(select(Category.id).where(Category.parent_id.in_(frontier)))
            if cid not in ids
        ]
        ids.extend(children)
        frontier = children
    return ids


# ১. নতুন হেল্পার ফাংশন যোগ করা হলো
def _attach_institutions(db: Session, articles: list[Article]) -> None:
    """প্রতিটা আর্টিকেলে প্রতিষ্ঠানের নাম/slug বসায় (একটাই ব্যাচ কুয়েরি, N+1 নেই)।
    এগুলো transient attribute, DB-তে সেভ হয় না -- featured_image_url যেভাবে বসানো হয় সেভাবেই।"""
    ids = {a.institution_id for a in articles if a.institution_id}
    if not ids:
        return
    rows = {i.id: i for i in db.scalars(select(Institution).where(Institution.id.in_(ids)))}
    for article in articles:
        inst = rows.get(article.institution_id) if article.institution_id else None
        if inst:
            article.institution_name = inst.name
            article.institution_slug = inst.slug


@router.get("/", response_model=list[ArticleListOut])
def list_articles(
    category_slug: str | None = None,
    skip: int = 0,
    limit: int = 20,
    db: Session = Depends(get_db),
    institution_slug: str | None = None,
    institution_type_id: int | None = None,  # ২. নতুন প্যারামিটার যোগ করা হলো
):
    stmt = select(Article).where(Article.status == "published")

    if category_slug:
        category = db.scalar(select(Category).where(Category.slug == category_slug))
        if not category:
            raise HTTPException(status_code=404, detail="ক্যাটাগরি পাওয়া যায়নি")
        stmt = stmt.where(
            Article.primary_category_id.in_(_category_with_descendant_ids(db, category.id))
        )

    if institution_slug:
        institution = db.scalar(select(Institution).where(Institution.slug == institution_slug))
        if not institution:
            raise HTTPException(status_code=404, detail="প্রতিষ্ঠান পাওয়া যায়নি")
        stmt = stmt.where(Article.institution_id == institution.id)

    # ৩. institution_type_id ফিল্টার যোগ করা হলো
    if institution_type_id:
        type_institution_ids = select(Institution.id).where(
            Institution.institution_type_id == institution_type_id
        )
        stmt = stmt.where(Article.institution_id.in_(type_institution_ids))

    stmt = stmt.order_by(Article.published_at.desc()).offset(skip).limit(limit)
    articles = list(db.scalars(stmt))

    article_ids = [a.id for a in articles]
    seo_rows = list(
        db.scalars(
            select(SeoMetadata).where(
                SeoMetadata.seoable_type == "Article", SeoMetadata.seoable_id.in_(article_ids)
            )
        )
    ) if article_ids else []
    seo_by_article = {s.seoable_id: s for s in seo_rows}

    asset_ids = [s.featured_image_asset_id for s in seo_rows if s.featured_image_asset_id]
    assets = list(db.scalars(select(MediaAsset).where(MediaAsset.id.in_(asset_ids)))) if asset_ids else []
    asset_by_id = {a.id: a for a in assets}

    for article in articles:
        seo = seo_by_article.get(article.id)
        if seo and seo.featured_image_asset_id:
            asset = asset_by_id.get(seo.featured_image_asset_id)
            if asset:
                article.featured_image_url = f"/{asset.file_path}"
                article.featured_image_alt = asset.alt_text

    _attach_institutions(db, articles)  # ৪. return-এর আগে হেল্পার কল করা হলো
    return articles


@router.get("/trending", response_model=list[ArticleListOut])
def list_trending_articles(limit: int = 5, db: Session = Depends(get_db)):
    stmt = (
        select(Article)
        .where(Article.status == "published")
        .order_by(Article.view_count.desc())
        .limit(limit)
    )
    articles = list(db.scalars(stmt))

    article_ids = [a.id for a in articles]
    seo_rows = list(
        db.scalars(
            select(SeoMetadata).where(
                SeoMetadata.seoable_type == "Article", SeoMetadata.seoable_id.in_(article_ids)
            )
        )
    ) if article_ids else []
    seo_by_article = {s.seoable_id: s for s in seo_rows}
    asset_ids = [s.featured_image_asset_id for s in seo_rows if s.featured_image_asset_id]
    assets = list(db.scalars(select(MediaAsset).where(MediaAsset.id.in_(asset_ids)))) if asset_ids else []
    asset_by_id = {a.id: a for a in assets}

    for article in articles:
        seo = seo_by_article.get(article.id)
        if seo and seo.featured_image_asset_id:
            asset = asset_by_id.get(seo.featured_image_asset_id)
            if asset:
                article.featured_image_url = f"/{asset.file_path}"
                article.featured_image_alt = asset.alt_text

    _attach_institutions(db, articles)  # ৪. এখানেও return-এর আগে হেল্পার কল করা হলো
    return articles


@router.get("/{slug}", response_model=ArticleOut)
def get_article(
    slug: str,
    current_user: User | None = Depends(get_current_user_optional),
    db: Session = Depends(get_db),
):
    stmt = (
        select(Article)
        .where(Article.slug == slug, Article.status == "published")
        .options(selectinload(Article.blocks), selectinload(Article.authors))
    )
    article = db.scalar(stmt)
    if not article:
        raise HTTPException(status_code=404, detail="আর্টিকেল পাওয়া যায়নি")

    access = evaluate_access(db, article, current_user)

    # কেবল আর্টিকেলটি আনলক থাকলে তবেই ReadHistory-তে পঠিত হিসেবে যোগ হবে
    if not access.locked:
        db.add(
            ReadHistory(
                user_id=current_user.id if current_user else None,
                article_id=article.id,
                read_at=_utcnow(),
            )
        )

    seo = db.scalar(
        select(SeoMetadata).where(
            SeoMetadata.seoable_id == article.id, SeoMetadata.seoable_type == "Article"
        )
    )
    if seo and seo.featured_image_asset_id:
        asset = db.scalar(select(MediaAsset).where(MediaAsset.id == seo.featured_image_asset_id))
        if asset:
            article.featured_image_url = f"/{asset.file_path}"
            article.featured_image_alt = asset.alt_text
            article.featured_image_caption = asset.caption
            article.featured_image_focal_x = asset.focal_x
            article.featured_image_focal_y = asset.focal_y

    _attach_institutions(db, [article])
    article.view_count += 1
    db.commit()
    db.refresh(article)

    # সতর্কতা অনুযায়ী: ORM অবজেক্টে সরাসরি পরিবর্তন না করে Pydantic কপি বানানো হচ্ছে
    out = ArticleOut.model_validate(article)
    out.is_locked = access.locked
    out.locked_reason = access.reason
    out.remaining_free = access.remaining_free
    if access.locked:
        out.rich_content = truncate_rich_content(out.rich_content)
        out.blocks = out.blocks[:3]
    return out



@router.get("/{slug}/comments", response_model=list[CommentOut])
def list_comments(slug: str, db: Session = Depends(get_db)):
    article = db.scalar(select(Article).where(Article.slug == slug))
    if not article:
        raise HTTPException(status_code=404, detail="আর্টিকেল পাওয়া যায়নি")

    stmt = select(Comment).where(
        Comment.article_id == article.id,
        Comment.status == "approved",
        Comment.deleted_at.is_(None),
    ).order_by(Comment.created_at.desc())
    return list(db.scalars(stmt))


@router.get("/{slug}/audio", response_model=AudioArticleOut)
def get_article_audio(slug: str, db: Session = Depends(get_db)):
    article = db.scalar(select(Article).where(Article.slug == slug))
    if not article:
        raise HTTPException(status_code=404, detail="আর্টিকেল পাওয়া যায়নি")

    audio = db.scalar(select(AudioArticle).where(AudioArticle.article_id == article.id))
    if not audio:
        raise HTTPException(status_code=404, detail="এই আর্টিকেলের কোনো অডিও ভার্সন নেই")
    return audio


@router.get("/{slug}/related", response_model=list[ArticleListOut])
def get_related_articles(slug: str, db: Session = Depends(get_db)):
    article = db.scalar(select(Article).where(Article.slug == slug))
    if not article:
        raise HTTPException(status_code=404, detail="আর্টিকেল পাওয়া যায়নি")

    stmt = (
        select(Article)
        .join(ArticleRelated, ArticleRelated.related_article_id == Article.id)
        .where(ArticleRelated.article_id == article.id, Article.status == "published")
        .order_by(ArticleRelated.sort_order)
    )
    return list(db.scalars(stmt))
