"""Module 6+10 — আর্টিকেল রিড + পেওয়াল মিটারিং, Role: public"""
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from sqlalchemy import func, select, update
from sqlalchemy.orm import Session, selectinload

from app.api.cache_http import cache_key, is_anonymous, private_json, public_json, respond
from app.api.deps import get_current_user_optional, get_db
from app.core import cache
from app.core.config import settings
from app.services.views import record_view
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
from app.services.article_media import attach_featured_images
from app.services import headline_test as _ht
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
    request: Request,
    category_slug: str | None = None,
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
    institution_slug: str | None = None,
    institution_type_id: int | None = None,  # ২. নতুন প্যারামিটার যোগ করা হলো
    division_id: int | None = None,
    district_id: int | None = None,
    upazila_id: int | None = None,
):
    return public_json(request, "articles", lambda: _list_articles(
        db, category_slug, skip, limit, institution_slug, institution_type_id, division_id, district_id, upazila_id))


def _list_articles(db, category_slug, skip, limit, institution_slug, institution_type_id,
                   division_id=None, district_id=None, upazila_id=None):
    stmt = select(Article).where(Article.status == "published")
    # 'আমার এলাকার খবর': একটা বিভাগ/জেলা/উপজেলা বাছলে তার নিচের সব খবর আসে (আর্টিকেলে তিন স্তরই বসানো থাকে)
    if division_id:
        stmt = stmt.where(Article.division_id == division_id)
    if district_id:
        stmt = stmt.where(Article.district_id == district_id)
    if upazila_id:
        stmt = stmt.where(Article.upazila_id == upazila_id)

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

    attach_featured_images(db, articles)
    _ht.attach(db, articles)

    _attach_institutions(db, articles)  # ৪. return-এর আগে হেল্পার কল করা হলো
    return [ArticleListOut.model_validate(a) for a in articles]


@router.get("/trending", response_model=list[ArticleListOut])
def list_trending_articles(request: Request, limit: int = Query(5, ge=1, le=50), db: Session = Depends(get_db)):
    return public_json(request, "trending", lambda: _trending(db, limit))


def _trending(db: Session, limit: int):
    stmt = (
        select(Article)
        .where(Article.status == "published")
        .order_by(Article.view_count.desc())
        .limit(limit)
    )
    articles = list(db.scalars(stmt))

    attach_featured_images(db, articles)
    _ht.attach(db, articles)

    _attach_institutions(db, articles)  # ৪. এখানেও return-এর আগে হেল্পার কল করা হলো
    return [ArticleListOut.model_validate(a) for a in articles]


@router.get("/{slug}", response_model=ArticleOut)
def get_article(
    slug: str,
    request: Request,
    current_user: User | None = Depends(get_current_user_optional),
    db: Session = Depends(get_db),
):
    anon = settings.CACHE_ENABLED and is_anonymous(request)
    key = cache_key(request, "article") if anon else None
    if key:
        hit = cache.get(key)
        if hit:  # অতিথি + আনলকড আর্টিকেলের ক্যাশ-হিট: DB-তে শুধু (ব্যাচ-করা) ভিউ-কাউন্ট
            aid, _, body = hit.partition(b"\n")
            record_view(db, int(aid))
            db.commit()
            return respond(request, body, settings.PUBLIC_CACHE_TTL)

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

    attach_featured_images(db, [article], detail=True)

    _attach_institutions(db, [article])
    # অ্যাটমিক ইনক্রিমেন্ট (read-modify-write নয়) — একসাথে অনেক পাঠকে কাউন্ট হারায় না
    record_view(db, article.id)  # Redis থাকলে ব্যাচে, নইলে সরাসরি অ্যাটমিক UPDATE
    db.commit()
    db.refresh(article)
    attach_featured_images(db, [article], detail=True)

    # সতর্কতা অনুযায়ী: ORM অবজেক্টে সরাসরি পরিবর্তন না করে Pydantic কপি বানানো হচ্ছে
    _ht.attach(db, [article])
    out = ArticleOut.model_validate(article)
    out.is_locked = access.locked
    out.locked_reason = access.reason
    out.remaining_free = access.remaining_free
    if out.rich_content:
        from app.services import richtext as _rt
        out.rich_content = _rt.strip_internal(out.rich_content)  # ফ্যাক্ট-চেক নোট পাঠকের কাছে যায় না
    if access.locked:
        out.rich_content = truncate_rich_content(out.rich_content)
        out.blocks = out.blocks[:3]
    if key and not access.locked:
        import json

        from fastapi.encoders import jsonable_encoder

        body = json.dumps(jsonable_encoder(out), ensure_ascii=False).encode()
        cache.put(key, f"{article.id}\n".encode() + body, settings.PUBLIC_CACHE_TTL)
        return respond(request, body, settings.PUBLIC_CACHE_TTL)
    return private_json(out)



@router.get("/{slug}/comments", response_model=list[CommentOut])
def list_comments(slug: str, db: Session = Depends(get_db)):
    article = db.scalar(select(Article).where(Article.slug == slug, Article.status == "published"))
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
    article = db.scalar(select(Article).where(Article.slug == slug, Article.status == "published"))
    if not article:
        raise HTTPException(status_code=404, detail="আর্টিকেল পাওয়া যায়নি")

    audio = db.scalar(select(AudioArticle).where(AudioArticle.article_id == article.id))
    if not audio:
        raise HTTPException(status_code=404, detail="এই আর্টিকেলের কোনো অডিও ভার্সন নেই")
    return audio


@router.get("/{slug}/related", response_model=list[ArticleListOut])
def get_related_articles(slug: str, db: Session = Depends(get_db)):
    article = db.scalar(select(Article).where(Article.slug == slug, Article.status == "published"))
    if not article:
        raise HTTPException(status_code=404, detail="আর্টিকেল পাওয়া যায়নি")

    stmt = (
        select(Article)
        .join(ArticleRelated, ArticleRelated.related_article_id == Article.id)
        .where(ArticleRelated.article_id == article.id, Article.status == "published")
        .order_by(ArticleRelated.sort_order)
    )
    rel = list(db.scalars(stmt))
    _ht.attach(db, rel)
    return rel
