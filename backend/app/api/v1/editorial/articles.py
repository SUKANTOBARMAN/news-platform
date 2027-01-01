"""Module 6 — Core Editorial Engine (CMS), Role: editorial"""
import re
from datetime import datetime, timedelta, timezone
from pydantic import BaseModel

from fastapi import APIRouter, Depends, Header, HTTPException, Query, status
from sqlalchemy import or_, select
from sqlalchemy.orm import Session, selectinload

from app.services import homepage as homepage_svc
from app.api.deps import get_current_user, get_db, require_permission
from app.models.taxonomy import Category, Tag
from app.models.user import User
from app.services.article_media import attach_featured_images
from app.services.notify import notify, users_with_permission
from app.services import richtext
from app.services import desks as desk_svc
from app.models.newsroom import EditorialDesk
from app.models.media import MediaAsset
from app.models.article import SlugRedirect, ArticleStatusHistory, Article, ArticleAuthor, ArticleBlock, ArticleTranslation, ContentEmbargo, EditorialLock, ArticleCollabState
from app.schemas.article import (
    ArticleAuthorAssignIn, ArticleAuthorOut, ArticleBlockCreate, ArticleBlockOut,
    ArticleBlockUpdate, NoteIn, StatusHistoryOut,
    ArticleCreate, ArticleOut, ArticleListOut, ArticleUpdate, BlockReorderIn, TagAssignIn,
    EmbargoCreateIn, EmbargoOut, ScheduleIn, TranslationLinkIn, TranslationOut,
)
from app.models.compliance import SeoMetadata
from app.schemas.compliance import SeoMetadataOut, SeoMetadataUpsertIn
from app.models.article import ArticleRelated
from app.schemas.article import RelatedArticleAddIn, RelatedArticleOut
from app.models.article import ArticleRevision, ArticleEditorialComment
from app.schemas.article import RevisionCreateIn, RevisionDetailOut, RevisionListOut, EditorialCommentCreateIn, EditorialCommentOut

router = APIRouter()
LOCK_DURATION_MINUTES = 5


def _utcnow() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


def _can_edit(db: Session, article: Article, user: User) -> bool:
    """articles.edit_any ধারী যেকোনোটা; নইলে শুধু নিজের (তৈরিকারী/লেখক) আর্টিকেল।"""
    if user.has_permission("articles.edit_any"):
        return True
    if not user.has_permission("articles.edit_own"):
        return False
    if article.created_by == user.id:
        return True
    return db.scalar(
        select(ArticleAuthor.id).where(
            ArticleAuthor.article_id == article.id, ArticleAuthor.user_id == user.id
        ).limit(1)
    ) is not None


def record_status(db: Session, article: Article, to_status: str, user_id: int | None, note: str | None = None, from_status: str | None = None) -> None:
    """স্ট্যাটাস ইতিহাসে এক লাইন যোগ (commit কলারের দায়িত্ব)।"""
    db.add(ArticleStatusHistory(
        article_id=article.id,
        from_status=from_status if from_status is not None else article.status,
        to_status=to_status,
        changed_by=user_id,
        note=(note or "").strip() or None,
    ))
    desk_svc.apply_holder(db, article, to_status)


def _load_editable(db: Session, article_id: int, user: User) -> Article:
    article = db.scalar(select(Article).where(Article.id == article_id))
    if not article:
        raise HTTPException(status_code=404, detail="আর্টিকেল পাওয়া যায়নি")
    if not _can_edit(db, article, user):
        raise HTTPException(status_code=403, detail="আপনি শুধু নিজের আর্টিকেল সম্পাদনা করতে পারবেন")
    # রিভিউ/অনুমোদন/প্রকাশের পর লেখক নিজে বদলাতে পারবেন না — এডিটর ফেরত পাঠালে (draft) আবার পারবেন
    if article.status != "draft" and not user.has_permission("articles.edit_any"):
        raise HTTPException(
            status_code=409,
            detail="রিভিউ বা প্রকাশের পর লেখা বদলানো যায় না — এডিটর ফেরত পাঠালে আবার সম্পাদনা করতে পারবেন",
        )
    return article


AUTO_REVISION_GAP_MINUTES = 5
AUTO_REVISION_KEEP = 40


def _check_lock(db: Session, article_id: int, user: User) -> None:
    """অন্য কেউ সক্রিয় লক ধরে থাকলে লেখা বদলানো যাবে না (আগে লক শুধু ব্যানার ছিল)।"""
    lock = db.scalar(select(EditorialLock).where(EditorialLock.article_id == article_id))
    if lock and lock.expires_at > _utcnow() and lock.locked_by_user_id != user.id:
        raise HTTPException(status_code=409, detail="আর্টিকেলটি এখন অন্য একজন এডিটর এডিট করছেন — তাঁর কাজ শেষ হলে আবার চেষ্টা করুন")


def _auto_revision(db: Session, article: Article, user: User) -> None:
    """কনটেন্ট বদলানোর ঠিক আগে পুরনো অবস্থার স্বয়ংক্রিয় স্ন্যাপশট — ৫ মিনিটে সর্বোচ্চ একটা, শেষ ৪০টি রাখা হয়।"""
    if not article.rich_content:
        return
    last = db.scalar(
        select(ArticleRevision).where(ArticleRevision.article_id == article.id)
        .order_by(ArticleRevision.created_at.desc()).limit(1)
    )
    now = _utcnow()
    if last and (now - last.created_at) < timedelta(minutes=AUTO_REVISION_GAP_MINUTES):
        return
    db.add(ArticleRevision(
        article_id=article.id, editor_id=user.id,
        diff_data={"rich_content": article.rich_content, "headline": article.headline, "sub_headline": article.sub_headline},
        snapshot_headline=article.headline, revision_reason="স্বয়ংক্রিয় সংরক্ষণ", revision_type="auto", created_at=now,
    ))
    db.flush()
    autos = list(db.scalars(
        select(ArticleRevision).where(ArticleRevision.article_id == article.id, ArticleRevision.revision_type == "auto")
        .order_by(ArticleRevision.created_at.desc())
    ))
    for old in autos[AUTO_REVISION_KEEP:]:
        db.delete(old)


@router.post("/", response_model=ArticleOut, status_code=status.HTTP_201_CREATED)
def create_article(payload: ArticleCreate, current_user: User = Depends(require_permission("articles.create")), db: Session = Depends(get_db)):
    existing = db.scalar(select(Article).where(Article.slug == payload.slug))
    if existing:
        raise HTTPException(status_code=400, detail="এই slug দিয়ে আর্টিকেল আগে থেকেই আছে")
    category = db.scalar(select(Category).where(Category.id == payload.primary_category_id))
    if not category:
        raise HTTPException(status_code=404, detail="ক্যাটাগরি পাওয়া যায়নি")
    if payload.featured_image_id and not db.get(MediaAsset, payload.featured_image_id):
        raise HTTPException(status_code=404, detail="ছবি (মিডিয়া) পাওয়া যায়নি")
    data = payload.model_dump()
    homepage_svc.apply_geo(db, data)
    homepage_svc.check_columnist(db, data)
    if data.get("desk_id"):
        if not db.get(EditorialDesk, data["desk_id"]):
            raise HTTPException(status_code=404, detail="ডেস্ক পাওয়া যায়নি")
    else:
        data["desk_id"] = desk_svc.desk_for_category(db, payload.primary_category_id)  # ক্যাটাগরি→ডেস্ক স্বয়ংক্রিয়
    article = Article(**data, created_by=current_user.id)
    db.add(article)
    db.flush()
    db.add(ArticleAuthor(article_id=article.id, user_id=current_user.id, is_primary=True))
    desk_svc.apply_holder(db, article, "draft")
    db.commit()
    db.refresh(article)
    return article


@router.get("/{article_id}", response_model=ArticleOut)
def get_article_editorial(
    article_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    stmt = select(Article).where(Article.id == article_id).options(
        selectinload(Article.blocks), selectinload(Article.authors)
    )
    article = db.scalar(stmt)
    if not article:
        raise HTTPException(status_code=404, detail="আর্টিকেল পাওয়া যায়নি")
    # ডেস্ক-ভূমিকা সব পড়তে পারে; সাংবাদিক শুধু নিজের (লেখক/তৈরিকারী)
    if not (current_user.has_permission("articles.review") or _can_edit(db, article, current_user)):
        raise HTTPException(status_code=403, detail="এই আর্টিকেল দেখার অনুমতি নেই")
    attach_featured_images(db, [article], detail=True)
    desk_svc.attach_desk_info(db, [article])
    return article

@router.get("/search/linkable")
def search_linkable_articles(
    q: str = Query("", max_length=100),
    limit: int = Query(8, ge=1, le=20),
    current_user: User = Depends(require_permission("editorial.access")),
    db: Session = Depends(get_db),
):
    """"এটাও পড়ুন" কার্ডের জন্য: শুধু প্রকাশিত লেখা, শিরোনাম/স্ল্যাগে খোঁজা।"""
    stmt = select(Article).where(Article.status == "published")
    term = q.strip()
    if term:
        like = f"%{term.replace('%', '').replace('_', '')}%"
        stmt = stmt.where(or_(Article.headline.ilike(like), Article.slug.ilike(like)))
    rows = list(db.scalars(stmt.order_by(Article.published_at.desc()).limit(limit)))
    attach_featured_images(db, rows)
    return [{"id": a.id, "slug": a.slug, "headline": a.headline,
             "image": getattr(a, "featured_image_url", None) or "",
             "published_at": a.published_at} for a in rows]


@router.get("/", response_model=list[ArticleListOut])
def list_editorial_articles(
    status_filter: str | None = None,
    assigned_editor_id: int | None = None,
    desk_id: int | None = None,
    holder_id: int | None = None,
    stuck_hours: int | None = Query(None, ge=1, le=24 * 60),
    skip: int = Query(0, ge=0),
    limit: int = Query(200, ge=1, le=500),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Review Queue-এর জন্য মূল endpoint -- status_filter="in_review" দিয়ে
    কল করলে সব রিভিউ-অপেক্ষমাণ আর্টিকেল পাওয়া যায় (journalist সাবমিট করার পর
    যেগুলো এখানে জমা হয়)। assigned_editor_id দিয়ে একজন নির্দিষ্ট এডিটরকে
    দেওয়া কাজও ফিল্টার করা যায়।
    """
    stmt = select(Article)
    # সাংবাদিক অন্যের খসড়া দেখতে পারবে না — শুধু ডেস্ক-ভূমিকা সব দেখে
    if not (current_user.has_permission("articles.review") or current_user.has_permission("articles.edit_any")):
        authored = select(ArticleAuthor.article_id).where(ArticleAuthor.user_id == current_user.id)
        stmt = stmt.where(or_(Article.created_by == current_user.id, Article.id.in_(authored)))
    if status_filter:
        stmt = stmt.where(Article.status == status_filter)
    if assigned_editor_id:
        stmt = stmt.where(Article.assigned_editor_id == assigned_editor_id)
    if desk_id:
        stmt = stmt.where(Article.desk_id == desk_id)
    if holder_id:
        stmt = stmt.where(Article.holder_id == holder_id)
    if stuck_hours:
        stmt = stmt.where(
            Article.status.in_(desk_svc.ACTIVE_STATUSES),
            Article.holder_since <= desk_svc.utcnow() - timedelta(hours=stuck_hours),
        )
    stmt = stmt.order_by(Article.created_at.desc()).offset(skip).limit(limit)
    rows = list(db.scalars(stmt))
    desk_svc.attach_desk_info(db, rows)
    return rows


@router.patch("/{article_id}", response_model=ArticleOut)
def update_article(
    article_id: int,
    payload: ArticleUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    x_collab: str | None = Header(default=None),
):
    article = _load_editable(db, article_id, current_user)
    data = payload.model_dump(exclude_unset=True)
    homepage_svc.apply_geo(db, data)
    homepage_svc.check_columnist(db, data)

    new_slug = data.pop("slug", None)
    if new_slug and new_slug != article.slug:
        if db.scalar(select(Article.id).where(Article.slug == new_slug)):
            raise HTTPException(status_code=400, detail="এই slug দিয়ে আর্টিকেল আগে থেকেই আছে")
        # প্রকাশিত লেখার slug বদলালে পুরনো URL যেন ভাঙে না — রিডাইরেক্ট রাখা হয়
        if article.status == "published":
            old = db.scalar(select(SlugRedirect).where(SlugRedirect.old_slug == article.slug))
            if not old:
                db.add(SlugRedirect(old_slug=article.slug, article_id=article.id))
        # নতুন slug আগে কোনো রিডাইরেক্টে থাকলে (ফিরে যাওয়া) সেটা মুছে ফেলি
        stale = db.scalar(select(SlugRedirect).where(SlugRedirect.old_slug == new_slug))
        if stale:
            db.delete(stale)
        article.slug = new_slug

    if data.get("featured_image_id"):
        if not db.get(MediaAsset, data["featured_image_id"]):
            raise HTTPException(status_code=404, detail="ছবি (মিডিয়া) পাওয়া যায়নি")

    if data.get("desk_id") and not db.get(EditorialDesk, data["desk_id"]):
        raise HTTPException(status_code=404, detail="ডেস্ক পাওয়া যায়নি")
    if "assigned_editor_id" in data and data["assigned_editor_id"] != article.assigned_editor_id:
        _reassign_after = True
    else:
        _reassign_after = False
    expected = data.pop("expected_version", None)
    if "rich_content" in data:
        from app.api.v1.editorial import collab as collab_svc
        collab_on = collab_svc.collab_active(db, article.id)
        if collab_on and x_collab != "1":
            raise HTTPException(status_code=409, detail="এই লেখায় এখন সহ-সম্পাদনা চলছে — পেজ রিফ্রেশ করে সহ-সম্পাদনায় যোগ দিন")
        if not (collab_on and x_collab == "1"):
            _check_lock(db, article.id, current_user)
            if x_collab != "1":
                collab_svc.reset_state(db, article.id)  # সহ-সম্পাদনা চলছে না; ক্লাসিক সেভে পুরনো Yjs অবস্থা অচল
        if expected is not None and expected != (article.rich_content_version or 0):
            raise HTTPException(
                status_code=409,
                detail="এই লেখা অন্য কোথাও (অন্য ট্যাব/ব্যক্তি) বদলে গেছে — আপনার সংস্করণ পুরনো",
                headers={"X-Current-Version": str(article.rich_content_version or 0)},
            )
        if data["rich_content"] is not None:
            try:
                data["rich_content"] = richtext.sanitize(data["rich_content"])
            except richtext.ContentError as e:
                raise HTTPException(status_code=422, detail=str(e))
        if data["rich_content"] != article.rich_content:
            _auto_revision(db, article, current_user)
            article.rich_content_version = (article.rich_content_version or 0) + 1
            words, minutes = richtext.stats(data["rich_content"])
            article.word_count = words
            article.reading_time_minutes = minutes or None

    for field, value in data.items():
        setattr(article, field, value)
    if _reassign_after or "desk_id" in data:
        desk_svc.refresh_editor_holder(db, article)
    db.commit()
    db.refresh(article)
    return article


@router.get("/{article_id}/checklist")
def publish_checklist(article_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """প্রকাশের আগে সম্পাদকীয় মান যাচাই — error থাকলে ok=false (প্রকাশ আটকায় না, শুধু সতর্ক করে)।"""
    article = db.scalar(select(Article).where(Article.id == article_id))
    if not article:
        raise HTTPException(status_code=404, detail="আর্টিকেল পাওয়া যায়নি")
    if not (_can_edit(db, article, current_user) or current_user.has_permission("articles.approve")):
        raise HTTPException(status_code=403, detail="অনুমতি নেই")
    items = richtext.checklist(
        article.rich_content, headline=article.headline,
        has_featured_image=bool(article.featured_image_id), has_category=bool(article.primary_category_id),
        seo_description=article.seo_description, excerpt=article.excerpt,
    )
    words, minutes = richtext.stats(article.rich_content)
    return {
        "ok": not any(i["level"] == "error" for i in items),
        "words": words, "reading_minutes": minutes, "items": items,
    }


@router.post("/{article_id}/publish", response_model=ArticleOut)
def publish_article(
    article_id: int,
    current_user: User = Depends(require_permission("articles.publish")),
    db: Session = Depends(get_db),
):
    article = db.scalar(select(Article).where(Article.id == article_id))
    if not article:
        raise HTTPException(status_code=404, detail="আর্টিকেল পাওয়া যায়নি")
    if article.status == "published":
        raise HTTPException(status_code=400, detail="আর্টিকেল ইতিমধ্যে প্রকাশিত")

    # ── মূল গ্যারান্টি: 'approved' ধাপ ছাড়া কখনো পাবলিশ হবে না ──
    if article.status != "approved":
        raise HTTPException(
            status_code=400,
            detail="প্রকাশের আগে আর্টিকেলকে 'অনুমোদিত' ধাপে আনতে হবে — Workflow প্যানেল থেকে ধাপে ধাপে এগিয়ে নাও।",
        )

    pending = richtext.count_suggestions(article.rich_content)
    if pending:
        raise HTTPException(
            status_code=400,
            detail=f"{pending}টি অমীমাংসিত সম্পাদনা-প্রস্তাব আছে — প্রকাশের আগে গ্রহণ বা বাতিল করুন",
        )

    fc = richtext.count_factchecks(article.rich_content)
    if fc["pending"] or fc["disputed"]:
        raise HTTPException(
            status_code=400,
            detail=f"যাচাই বাকি দাবি আছে ({fc['pending']}টি অমীমাংসিত, {fc['disputed']}টি বিতর্কিত) — প্রকাশের আগে ফ্যাক্ট-চেক শেষ করুন",
        )

    active_embargo = db.scalar(
        select(ContentEmbargo).where(
            ContentEmbargo.article_id == article_id,
            ContentEmbargo.lifted_at.is_(None),
            ContentEmbargo.embargo_until > _utcnow(),
        )
    )
    if active_embargo:
        raise HTTPException(
            status_code=400,
            detail=f"এই আর্টিকেলে এমবার্গো আছে {active_embargo.embargo_until} পর্যন্ত",
        )

    record_status(db, article, "published", current_user.id)
    article.status = "published"
    article.published_at = _utcnow()
    if article.created_by and article.created_by != current_user.id:
        notify(db, [article.created_by], type="ArticlePublished", title="আপনার লেখা প্রকাশিত হয়েছে",
               body=article.headline, url=f"/articles/{article.slug}")
    db.commit()
    db.refresh(article)
    return article

@router.delete("/{article_id}", status_code=status.HTTP_204_NO_CONTENT)
def archive_article(
    article_id: int,
    _: User = Depends(require_permission("articles.delete")),
    db: Session = Depends(get_db),
):
    article = db.scalar(select(Article).where(Article.id == article_id))
    if not article:
        raise HTTPException(status_code=404, detail="আর্টিকেল পাওয়া যায়নি")
    record_status(db, article, "archived", _.id)
    article.status = "archived"
    db.commit()


@router.post("/{article_id}/blocks", response_model=ArticleBlockOut, status_code=201)
def add_block(
    article_id: int, payload: ArticleBlockCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    _load_editable(db, article_id, current_user)
    block = ArticleBlock(article_id=article_id, **payload.model_dump())
    db.add(block)
    db.commit()
    db.refresh(block)
    return block


@router.put("/{article_id}/blocks/reorder", status_code=204)
def reorder_blocks(
    article_id: int, payload: BlockReorderIn,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    _load_editable(db, article_id, current_user)
    for order, block_id in enumerate(payload.block_ids_in_order):
        block = db.scalar(select(ArticleBlock).where(ArticleBlock.id == block_id, ArticleBlock.article_id == article_id))
        if block:
            block.sort_order = order
    db.commit()


@router.delete("/{article_id}/blocks/{block_id}", status_code=204)
def delete_block(
    article_id: int, block_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    _load_editable(db, article_id, current_user)
    block = db.scalar(select(ArticleBlock).where(ArticleBlock.id == block_id, ArticleBlock.article_id == article_id))
    if not block:
        raise HTTPException(status_code=404, detail="ব্লক পাওয়া যায়নি")
    db.delete(block)
    db.commit()


@router.put("/{article_id}/tags", response_model=ArticleOut)
def set_article_tags(
    article_id: int, payload: TagAssignIn,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    article = _load_editable(db, article_id, current_user)
    tags = list(db.scalars(select(Tag).where(Tag.id.in_(payload.tag_ids))))
    article.tags = tags
    db.commit()
    db.refresh(article)
    return article


@router.post("/{article_id}/authors", response_model=ArticleAuthorOut, status_code=201)
def add_author(
    article_id: int, payload: ArticleAuthorAssignIn,
    _: User = Depends(require_permission("articles.edit_any")),
    db: Session = Depends(get_db),
):
    article = db.scalar(select(Article).where(Article.id == article_id))
    if not article:
        raise HTTPException(status_code=404, detail="আর্টিকেল পাওয়া যায়নি")
    author = ArticleAuthor(article_id=article_id, **payload.model_dump())
    db.add(author)
    db.commit()
    db.refresh(author)
    return author


@router.post("/{article_id}/lock", status_code=200)
def acquire_lock(article_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    existing = db.scalar(select(EditorialLock).where(EditorialLock.article_id == article_id))
    now = _utcnow()
    if existing:
        if existing.expires_at > now and existing.locked_by_user_id != current_user.id:
            raise HTTPException(status_code=409, detail="আর্টিকেলটি এখন অন্য একজন এডিটর এডিট করছেন")
        existing.locked_by_user_id = current_user.id
        existing.expires_at = now + timedelta(minutes=LOCK_DURATION_MINUTES)
    else:
        db.add(EditorialLock(article_id=article_id, locked_by_user_id=current_user.id, expires_at=now + timedelta(minutes=LOCK_DURATION_MINUTES)))
    db.commit()
    return {"locked": True, "expires_in_minutes": LOCK_DURATION_MINUTES}


@router.delete("/{article_id}/lock", status_code=204)
def release_lock(article_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    existing = db.scalar(select(EditorialLock).where(EditorialLock.article_id == article_id))
    if existing and existing.locked_by_user_id == current_user.id:
        db.delete(existing)
        db.commit()   


# ── Translations ──


@router.post("/{article_id}/translations", response_model=TranslationOut, status_code=201)
def link_translation(
    article_id: int,
    payload: TranslationLinkIn,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    source = db.scalar(select(Article).where(Article.id == article_id))
    translated = db.scalar(select(Article).where(Article.id == payload.translated_article_id))
    if not source or not translated:
        raise HTTPException(status_code=404, detail="আর্টিকেল পাওয়া যায়নি")

    translation = ArticleTranslation(
        source_article_id=article_id,
        translated_article_id=payload.translated_article_id,
        locale=payload.locale,
        translator_id=current_user.id if not payload.is_ai_translated else None,
        is_ai_translated=payload.is_ai_translated,
    )
    db.add(translation)
    db.commit()
    db.refresh(translation)
    return translation


@router.get("/{article_id}/translations", response_model=list[TranslationOut])
def list_translations(article_id: int, db: Session = Depends(get_db)):
    stmt = select(ArticleTranslation).where(ArticleTranslation.source_article_id == article_id)
    return list(db.scalars(stmt))


# ── Content Embargo ──


@router.post("/{article_id}/embargo", response_model=EmbargoOut, status_code=201)
def create_embargo(
    article_id: int,
    payload: EmbargoCreateIn,
    current_user: User = Depends(require_permission("articles.edit_any")),
    db: Session = Depends(get_db),
):
    article = db.scalar(select(Article).where(Article.id == article_id))
    if not article:
        raise HTTPException(status_code=404, detail="আর্টিকেল পাওয়া যায়নি")

    embargo = ContentEmbargo(
        article_id=article_id,
        embargo_until=payload.embargo_until,
        reason=payload.reason,
        created_by=current_user.id,
    )
    db.add(embargo)
    db.commit()
    db.refresh(embargo)
    return embargo


@router.post("/{article_id}/embargo/{embargo_id}/lift", response_model=EmbargoOut)
def lift_embargo(
    article_id: int, embargo_id: int,
    _: User = Depends(require_permission("articles.edit_any")),
    db: Session = Depends(get_db),
):
    embargo = db.scalar(
        select(ContentEmbargo).where(
            ContentEmbargo.id == embargo_id, ContentEmbargo.article_id == article_id
        )
    )
    if not embargo:
        raise HTTPException(status_code=404, detail="এমবার্গো পাওয়া যায়নি")
    embargo.lifted_at = _utcnow()
    db.commit()
    db.refresh(embargo)
    return embargo

# ── SEO Metadata ──


@router.put("/{article_id}/seo", response_model=SeoMetadataOut)
def upsert_seo_metadata(
    article_id: int, payload: SeoMetadataUpsertIn,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    article = _load_editable(db, article_id, current_user)

    seo = db.scalar(
        select(SeoMetadata).where(
            SeoMetadata.seoable_id == article_id, SeoMetadata.seoable_type == "Article"
        )
    )
    # শুধু যে ফিল্ডগুলো পাঠানো হয়েছে সেগুলোই বদলাবে — নইলে মেটা টাইটেল সেভ করলে ডেসক্রিপশন/ছবি মুছে যেত
    sent = payload.model_dump(exclude_unset=True)
    if seo:
        for field, value in sent.items():
            setattr(seo, field, value)
    else:
        seo = SeoMetadata(seoable_id=article_id, seoable_type="Article", **sent)
        db.add(seo)

    # ফিচার ইমেজের একক উৎস: Article.featured_image_id (SEO প্যানেল থেকে বাছলে/সরালে সিঙ্ক হয়)
    if "featured_image_asset_id" in sent:
        article.featured_image_id = sent["featured_image_asset_id"]
    db.commit()
    db.refresh(seo)
    return seo


@router.get("/{article_id}/seo", response_model=SeoMetadataOut)
def get_seo_metadata(article_id: int, db: Session = Depends(get_db)):
    seo = db.scalar(
        select(SeoMetadata).where(
            SeoMetadata.seoable_id == article_id, SeoMetadata.seoable_type == "Article"
        )
    )
    if not seo:
        raise HTTPException(status_code=404, detail="এই আর্টিকেলের কোনো SEO ডেটা নেই")
    return seo

# ── Scheduling & Review Workflow ──


def _missing_for_review(db: Session, article: Article) -> list[str]:
    """রিভিউয়ে পাঠানোর ন্যূনতম শর্ত — শিরোনাম, ক্যাটাগরি, কিছু বিষয়বস্তু।"""
    missing = []
    if not (article.headline or "").strip():
        missing.append("শিরোনাম")
    if not article.primary_category_id:
        missing.append("ক্যাটাগরি")
    has_body = bool(article.rich_content) or db.scalar(
        select(ArticleBlock.id).where(ArticleBlock.article_id == article.id).limit(1)
    ) is not None
    if not has_body:
        missing.append("লেখার বিষয়বস্তু")
    return missing


@router.post("/{article_id}/submit-for-review", response_model=ArticleOut)
def submit_for_review(
    article_id: int,
    current_user: User = Depends(require_permission("articles.submit")),
    db: Session = Depends(get_db),
):
    article = _load_editable(db, article_id, current_user)
    if article.status != "draft":
        raise HTTPException(status_code=400, detail="শুধু draft আর্টিকেল রিভিউতে পাঠানো যায়")
    missing = _missing_for_review(db, article)
    if missing:
        raise HTTPException(status_code=422, detail="রিভিউতে পাঠানোর আগে পূরণ করুন: " + "، ".join(missing))
    record_status(db, article, "in_review", current_user.id)
    article.status = "in_review"
    to = [article.assigned_editor_id] if article.assigned_editor_id else users_with_permission(db, "articles.review", exclude_id=current_user.id)
    notify(db, [i for i in to if i != current_user.id], type="ArticleSubmitted",
           title="রিভিউয়ের জন্য নতুন লেখা", body=article.headline, url="/editorial/review")
    db.commit()
    db.refresh(article)
    return article


# ── Related Articles ──


@router.post("/{article_id}/related", response_model=RelatedArticleOut, status_code=201)
def add_related_article(article_id: int, payload: RelatedArticleAddIn, db: Session = Depends(get_db)):
    if article_id == payload.related_article_id:
        raise HTTPException(status_code=400, detail="একটা আর্টিকেল নিজের সাথে সম্পর্কিত হতে পারে না")

    target = db.scalar(select(Article).where(Article.id == payload.related_article_id))
    if not target:
        raise HTTPException(status_code=404, detail="সম্পর্কিত আর্টিকেল পাওয়া যায়নি")

    existing = db.scalar(
        select(ArticleRelated).where(
            ArticleRelated.article_id == article_id,
            ArticleRelated.related_article_id == payload.related_article_id,
        )
    )
    if existing:
        raise HTTPException(status_code=400, detail="এটা ইতিমধ্যে সম্পর্কিত হিসেবে যোগ করা আছে")

    related = ArticleRelated(article_id=article_id, **payload.model_dump())
    db.add(related)
    db.commit()
    db.refresh(related)
    return related


@router.get("/{article_id}/related", response_model=list[RelatedArticleOut])
def list_related_articles(article_id: int, db: Session = Depends(get_db)):
    stmt = select(ArticleRelated).where(ArticleRelated.article_id == article_id).order_by(
        ArticleRelated.sort_order
    )
    return list(db.scalars(stmt))


@router.delete("/{article_id}/related/{related_id}", status_code=204)
def remove_related_article(article_id: int, related_id: int, db: Session = Depends(get_db)):
    related = db.scalar(
        select(ArticleRelated).where(
            ArticleRelated.id == related_id, ArticleRelated.article_id == article_id
        )
    )
    if related:
        db.delete(related)
        db.commit()

# ── Extended Review Workflow ──

# প্রকাশ (/publish) ও শিডিউল (/schedule, /unschedule) আলাদা এন্ডপয়েন্টে —
# সেখানে articles.publish / articles.schedule পারমিশন, এমবার্গো ও সময় যাচাই হয়।
# তাই এই জেনেরিক পথে published/scheduled কখনোই নেই।
VALID_TRANSITIONS = {
    "draft": ["in_review"],
    "in_review": ["fact_checking", "approved", "draft"],
    "fact_checking": ["approved", "in_review"],
    "approved": ["in_review"],
}


@router.post("/{article_id}/transition", response_model=ArticleOut)
def transition_status(
    article_id: int,
    new_status: str,
    note: str | None = None,
    reviewer: User = Depends(require_permission("articles.review")),
    db: Session = Depends(get_db),
):
    """
    Draft → In Review → Fact Checking → Approved → Published -- প্রতিটা ধাপ
    এই একটা জেনেরিক endpoint দিয়েই হয় (আলাদা আলাদা endpoint না বানিয়ে),
    VALID_TRANSITIONS ম্যাপ দিয়ে বৈধ পরের ধাপ যাচাই হয়।
    """
    article = db.scalar(select(Article).where(Article.id == article_id))
    if not article:
        raise HTTPException(status_code=404, detail="আর্টিকেল পাওয়া যায়নি")

    allowed = VALID_TRANSITIONS.get(article.status, [])
    if new_status not in allowed:
        raise HTTPException(
            status_code=400,
            detail=f"'{article.status}' থেকে '{new_status}'-এ যাওয়া যায় না",
        )
    # লেখককে ফেরত পাঠালে কারণ বাধ্যতামূলক — যাতে সাংবাদিক জানে কী ঠিক করতে হবে
    if new_status == "draft" and not (note or "").strip():
        raise HTTPException(status_code=400, detail="ফেরত পাঠানোর কারণ (note) লিখতে হবে")
    if new_status == "approved" and not reviewer.has_permission("articles.approve"):
        raise HTTPException(status_code=403, detail="অনুমোদনের অনুমতি নেই (articles.approve) — অনুমোদনের ক্ষমতা আছে এমন এডিটরকে দিয়ে করান")
    # নিজের লেখা নিজে অনুমোদন নয় (দ্বিতীয় জোড়া চোখ) — শুধু super_admin ব্যতিক্রম
    if new_status == "approved" and article.created_by == reviewer.id and not any(r.name == "super_admin" for r in reviewer.roles):
        raise HTTPException(status_code=403, detail="নিজের লেখা নিজে অনুমোদন করা যায় না — অন্য এডিটরকে দিয়ে অনুমোদন করান")
    record_status(db, article, new_status, reviewer.id, note)
    article.status = new_status
    if new_status in ("fact_checking", "approved", "draft") and article.created_by != reviewer.id and article.created_by:
        msg = {"draft": "আপনার লেখা ফেরত পাঠানো হয়েছে", "approved": "আপনার লেখা অনুমোদিত হয়েছে", "fact_checking": "আপনার লেখা ফ্যাক্ট-চেকিংয়ে গেছে"}[new_status]
        notify(db, [article.created_by], type="ArticleStatusChanged", title=msg,
               body=(note or article.headline), url=f"/editorial/articles/{article.id}")
    db.commit()
    db.refresh(article)
    return article


@router.post("/{article_id}/assign-editor", response_model=ArticleOut)
def assign_editor(
    article_id: int,
    editor_id: int,
    _: User = Depends(require_permission("articles.assign")),
    db: Session = Depends(get_db),
):
    article = db.scalar(select(Article).where(Article.id == article_id))
    if not article:
        raise HTTPException(status_code=404, detail="আর্টিকেল পাওয়া যায়নি")
    editor = db.scalar(select(User).where(User.id == editor_id))
    if not editor:
        raise HTTPException(status_code=404, detail="এডিটর পাওয়া যায়নি")
    article.assigned_editor_id = editor_id
    desk_svc.refresh_editor_holder(db, article)
    db.commit()
    db.refresh(article)
    return article


class HandoffIn(BaseModel):
    to_user_id: int
    note: str | None = None


@router.post("/{article_id}/handoff", response_model=ArticleOut)
def handoff_article(
    article_id: int,
    payload: HandoffIn,
    current_user: User = Depends(require_permission("articles.assign")),
    db: Session = Depends(get_db),
):
    """সম্পাদক পুনর্নির্ধারণ/হস্তান্তর — ইতিহাসে লাইন, নতুন দায়িত্বপ্রাপ্তকে নোটিফিকেশন।"""
    article = db.scalar(select(Article).where(Article.id == article_id))
    if not article:
        raise HTTPException(status_code=404, detail="আর্টিকেল পাওয়া যায়নি")
    if article.status in ("published", "archived"):
        raise HTTPException(status_code=400, detail="প্রকাশিত/আর্কাইভ লেখা হস্তান্তর করা যায় না")
    target = db.get(User, payload.to_user_id)
    if not target or not target.is_active:
        raise HTTPException(status_code=404, detail="ব্যবহারকারী পাওয়া যায়নি")
    if not target.has_permission("articles.review"):
        raise HTTPException(status_code=400, detail="এই ব্যবহারকারীর রিভিউ করার অনুমতি নেই")
    prev = article.assigned_editor_id
    article.assigned_editor_id = target.id
    name = f"{target.first_name} {target.last_name}".strip()
    db.add(ArticleStatusHistory(
        article_id=article.id, from_status=article.status, to_status=article.status, changed_by=current_user.id,
        note=f"হস্তান্তর → {name}" + (f": {payload.note.strip()}" if (payload.note or "").strip() else ""),
    ))
    if prev != target.id:
        desk_svc.refresh_editor_holder(db, article)
        if target.id != current_user.id:
            notify(db, [target.id], type="ArticleHandoff", title="আপনার কাছে একটি লেখা হস্তান্তর হয়েছে",
                   body=article.headline, url=f"/editorial/articles/{article.id}")
    db.commit()
    db.refresh(article)
    desk_svc.attach_desk_info(db, [article])
    return article


# ── Editorial Lock: status check + co-author removal ──


@router.get("/{article_id}/lock")
def get_lock_status(article_id: int, db: Session = Depends(get_db)):
    lock = db.scalar(select(EditorialLock).where(EditorialLock.article_id == article_id))
    if not lock or lock.expires_at < _utcnow():
        return {"locked": False}
    holder = db.scalar(select(User).where(User.id == lock.locked_by_user_id))
    return {
        "locked": True,
        "locked_by_user_id": lock.locked_by_user_id,
        "locked_by_name": f"{holder.first_name} {holder.last_name}" if holder else "কেউ একজন",
        "expires_at": lock.expires_at.isoformat(),
    }


@router.delete("/{article_id}/authors/{user_id}", status_code=204)
def remove_author(
    article_id: int, user_id: int,
    _: User = Depends(require_permission("articles.edit_any")),
    db: Session = Depends(get_db),
):
    author = db.scalar(
        select(ArticleAuthor).where(
            ArticleAuthor.article_id == article_id, ArticleAuthor.user_id == user_id
        )
    )
    if author:
        db.delete(author)
        db.commit()

# ── Version History ──


@router.post("/{article_id}/revisions", response_model=RevisionListOut, status_code=201)
def create_revision_snapshot(
    article_id: int,
    payload: RevisionCreateIn,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    বর্তমান আর্টিকেলের একটা স্ন্যাপশট তৈরি করে -- পুরো rich_content JSON +
    headline/sub_headline diff_data (JSON) ফিল্ডে সংরক্ষিত হয় (আসল diff
    algorithm না, পুরো স্ন্যাপশট -- ফ্রন্টএন্ডে দুটো স্ন্যাপশট তুলনা করে
    word-level diff দেখানো হয়)।
    """
    article = db.scalar(select(Article).where(Article.id == article_id))
    if not article:
        raise HTTPException(status_code=404, detail="আর্টিকেল পাওয়া যায়নি")

    revision = ArticleRevision(
        article_id=article_id,
        editor_id=current_user.id,
        diff_data={
            "rich_content": article.rich_content,
            "headline": article.headline,
            "sub_headline": article.sub_headline,
        },
        snapshot_headline=article.headline,
        revision_reason=payload.revision_reason,
        revision_type="edit",
        created_at=_utcnow(),
    )
    db.add(revision)
    db.commit()
    db.refresh(revision)
    return revision


@router.get("/{article_id}/revisions", response_model=list[RevisionListOut])
def list_revisions(article_id: int, db: Session = Depends(get_db)):
    stmt = select(ArticleRevision).where(ArticleRevision.article_id == article_id).order_by(
        ArticleRevision.created_at.desc()
    )
    return list(db.scalars(stmt))


@router.get("/{article_id}/revisions/{revision_id}", response_model=RevisionDetailOut)
def get_revision(article_id: int, revision_id: int, db: Session = Depends(get_db)):
    revision = db.scalar(
        select(ArticleRevision).where(
            ArticleRevision.id == revision_id, ArticleRevision.article_id == article_id
        )
    )
    if not revision:
        raise HTTPException(status_code=404, detail="ভার্সন পাওয়া যায়নি")
    return revision


@router.post("/{article_id}/revisions/{revision_id}/rollback", response_model=ArticleOut)
def rollback_to_revision(
    article_id: int, revision_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    রোলব্যাক করার আগে বর্তমান অবস্থারও একটা স্ন্যাপশট নেওয়া হয় (revision_type=
    "rollback" হিসেবে চিহ্নিত) -- যাতে রোলব্যাকও নিজেই আরেকটা ইতিহাসের পয়েন্ট
    হয়ে যায়, ডেটা হারিয়ে না যায়।
    """
    article = _load_editable(db, article_id, current_user)

    from app.api.v1.editorial import collab as collab_svc
    if collab_svc.collab_active(db, article.id):
        raise HTTPException(status_code=409, detail="এখন সহ-সম্পাদনা চলছে — সবাই বেরিয়ে গেলে রোলব্যাক করুন")
    collab_svc.reset_state(db, article.id)  # পুরনো অবস্থা অচল — পরের সেশনে নতুন লেখা থেকে শুরু

    revision = db.scalar(
        select(ArticleRevision).where(
            ArticleRevision.id == revision_id, ArticleRevision.article_id == article_id
        )
    )
    if not revision:
        raise HTTPException(status_code=404, detail="ভার্সন পাওয়া যায়নি")

    # রোলব্যাকের আগে বর্তমান অবস্থার একটা নিরাপত্তা-স্ন্যাপশট
    db.add(
        ArticleRevision(
            article_id=article_id,
            editor_id=current_user.id,
            diff_data={
                "rich_content": article.rich_content,
                "headline": article.headline,
                "sub_headline": article.sub_headline,
            },
            snapshot_headline=article.headline,
            revision_reason="রোলব্যাকের আগে অটো-স্ন্যাপশট",
            revision_type="rollback",
            created_at=_utcnow(),
        )
    )

    _check_lock(db, article.id, current_user)
    restored = revision.diff_data.get("rich_content")
    if restored is not None:
        try:
            restored = richtext.sanitize(restored)
        except richtext.ContentError as e:
            raise HTTPException(status_code=422, detail=f"এই সংস্করণ ফেরানো যাচ্ছে না: {e}")
    article.rich_content = restored
    article.rich_content_version = (article.rich_content_version or 0) + 1
    words, minutes = richtext.stats(restored)
    article.word_count = words
    article.reading_time_minutes = minutes or None
    article.headline = revision.diff_data.get("headline", article.headline)
    article.sub_headline = revision.diff_data.get("sub_headline")

    db.commit()
    db.refresh(article)
    return article

# ── Inline Editorial Comments ──


@router.post("/{article_id}/comments", response_model=EditorialCommentOut, status_code=201)
def add_editorial_comment(
    article_id: int,
    payload: EditorialCommentCreateIn,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    নতুন থ্রেড (নতুন comment_key দিয়ে) অথবা বিদ্যমান থ্রেডে রিপ্লাই -- দুটোই
    একই endpoint দিয়ে হয়, comment_key ফ্রন্টএন্ড থেকেই জেনারেট হয়ে আসে
    (নতুন থ্রেডের জন্য uuid, রিপ্লাইয়ের জন্য বিদ্যমান key)।
    """
    body = (payload.body or "").strip()
    if not body:
        raise HTTPException(400, "মন্তব্য খালি রাখা যাবে না")
    if not db.get(Article, article_id):
        raise HTTPException(404, "আর্টিকেল পাওয়া যায়নি")
    comment = ArticleEditorialComment(
        article_id=article_id,
        comment_key=payload.comment_key,
        author_id=current_user.id,
        body=body,
        created_at=_utcnow(),
    )
    db.add(comment)
    _notify_mentions(db, article_id, body, current_user)
    db.commit()
    db.refresh(comment)
    return _comment_out(db, [comment])[0]


_MENTION_RE = re.compile(r"@\[[^\]]*\]\(user:(\d+)\)")


def _notify_mentions(db: Session, article_id: int, body: str, author: User) -> None:
    """@[নাম](user:ID) টোকেন থেকে উল্লেখিত সক্রিয় সম্পাদকীয় কর্মীদের নোটিফাই।"""
    ids = {int(m) for m in _MENTION_RE.findall(body)} - {author.id}
    if not ids:
        return
    article = db.get(Article, article_id)
    targets = [u.id for u in db.scalars(select(User).where(User.id.in_(ids), User.is_active.is_(True)))
               if u.has_permission("editorial.access")]
    if targets:
        snippet = _MENTION_RE.sub(lambda m: "@", body)[:120]
        notify(db, targets, type="EditorialMention",
               title=f"{author.first_name} {author.last_name} আপনাকে উল্লেখ করেছেন",
               body=f"{article.headline}: {snippet}", url=f"/editorial/articles/{article_id}")


def _comment_out(db: Session, comments: list) -> list[EditorialCommentOut]:
    uids = {c.author_id for c in comments}
    names = {u.id: f"{u.first_name} {u.last_name}".strip() for u in db.scalars(select(User).where(User.id.in_(uids)))} if uids else {}
    return [EditorialCommentOut(id=c.id, comment_key=c.comment_key, author_id=c.author_id,
                                author_name=names.get(c.author_id), body=c.body,
                                is_resolved=c.is_resolved, created_at=c.created_at) for c in comments]


@router.get("/{article_id}/comments", response_model=list[EditorialCommentOut])
def list_editorial_comments(article_id: int, db: Session = Depends(get_db)):
    """
    সব থ্রেডের সব বার্তা ফ্ল্যাট লিস্টে রিটার্ন করে -- ফ্রন্টএন্ড
    comment_key দিয়ে group করে নেয়।
    """
    stmt = select(ArticleEditorialComment).where(
        ArticleEditorialComment.article_id == article_id
    ).order_by(ArticleEditorialComment.created_at)
    return _comment_out(db, list(db.scalars(stmt)))


@router.post("/{article_id}/comments/{comment_key}/resolve", status_code=204)
def resolve_editorial_comment_thread(article_id: int, comment_key: str, db: Session = Depends(get_db)):
    stmt = select(ArticleEditorialComment).where(
        ArticleEditorialComment.article_id == article_id,
        ArticleEditorialComment.comment_key == comment_key,
    )
    for comment in db.scalars(stmt):
        comment.is_resolved = True
    db.commit()

class ScheduleIn(BaseModel):
    scheduled_at: datetime   # ISO, যেমন 2026-12-23T09:00:00Z

    
@router.post("/{article_id}/schedule")
def schedule_article(
    article_id: int,
    payload: ScheduleIn,
    db: Session = Depends(get_db),
    user: User = Depends(require_permission("articles.schedule")),
):

    article = db.get(Article, article_id)
    if not article:
        raise HTTPException(404, "আর্টিকেল পাওয়া যায়নি")
    if article.status not in ("approved", "scheduled"):
        raise HTTPException(400, "শুধু approved আর্টিকেল শিডিউল করা যায়")

    when = payload.scheduled_at
    if when.tzinfo is None:
        when = when.replace(tzinfo=timezone.utc)
    when_utc = when.astimezone(timezone.utc)
    if when_utc < datetime.now(timezone.utc) + timedelta(minutes=1):
        raise HTTPException(400, "ভবিষ্যতের সময় দিন (কমপক্ষে ১ মিনিট পর)")

    record_status(db, article, "scheduled", user.id)
    article.status = "scheduled"
    article.scheduled_at = when_utc.replace(tzinfo=None)  # DB-তে naive UTC
    db.commit()
    return {"id": article.id, "status": article.status, "scheduled_at": article.scheduled_at}


@router.post("/{article_id}/unschedule")
def unschedule_article(
    article_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(require_permission("articles.schedule")),
):
    article = db.get(Article, article_id)
    if not article or article.status != "scheduled":
        raise HTTPException(400, "আর্টিকেলটি scheduled অবস্থায় নেই")
    record_status(db, article, "approved", user.id, "শিডিউল বাতিল")
    article.status = "approved"
    article.scheduled_at = None
    db.commit()
    return {"id": article.id, "status": article.status}

# ── ব্লক সম্পাদনা ──


@router.patch("/{article_id}/blocks/{block_id}", response_model=ArticleBlockOut)
def update_block(
    article_id: int, block_id: int, payload: ArticleBlockUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    _load_editable(db, article_id, current_user)
    block = db.scalar(select(ArticleBlock).where(ArticleBlock.id == block_id, ArticleBlock.article_id == article_id))
    if not block:
        raise HTTPException(status_code=404, detail="ব্লক পাওয়া যায়নি")
    for field, value in payload.model_dump(exclude_unset=True).items():
        if value is not None:
            setattr(block, field, value)
    db.commit()
    db.refresh(block)
    return block


# ── স্ট্যাটাস ইতিহাস ──


@router.get("/{article_id}/history", response_model=list[StatusHistoryOut])
def status_history(article_id: int, db: Session = Depends(get_db)):
    if not db.get(Article, article_id):
        raise HTTPException(status_code=404, detail="আর্টিকেল পাওয়া যায়নি")
    rows = db.execute(
        select(ArticleStatusHistory, User.first_name, User.last_name)
        .outerjoin(User, User.id == ArticleStatusHistory.changed_by)
        .where(ArticleStatusHistory.article_id == article_id)
        .order_by(ArticleStatusHistory.created_at.desc(), ArticleStatusHistory.id.desc())
    ).all()
    out = []
    for h, fn, ln in rows:
        item = StatusHistoryOut.model_validate(h)
        item.changed_by_name = f"{fn or ''} {ln or ''}".strip() or None
        out.append(item)
    return out


# ── আনপাবলিশ / পুনরুদ্ধার / কপি ──


@router.post("/{article_id}/unpublish", response_model=ArticleOut)
def unpublish_article(
    article_id: int, payload: NoteIn,
    user: User = Depends(require_permission("articles.publish")),
    db: Session = Depends(get_db),
):
    """প্রকাশিত লেখা সাইট থেকে নামানো (আবার 'অনুমোদিত' ধাপে)। কারণ বাধ্যতামূলক।"""
    article = db.get(Article, article_id)
    if not article:
        raise HTTPException(status_code=404, detail="আর্টিকেল পাওয়া যায়নি")
    if article.status != "published":
        raise HTTPException(status_code=400, detail="শুধু প্রকাশিত আর্টিকেল আনপাবলিশ করা যায়")
    if not (payload.note or "").strip():
        raise HTTPException(status_code=400, detail="আনপাবলিশের কারণ লিখতে হবে")
    record_status(db, article, "approved", user.id, payload.note)
    article.status = "approved"
    db.commit()
    db.refresh(article)
    return article


@router.post("/{article_id}/restore", response_model=ArticleOut)
def restore_article(
    article_id: int,
    user: User = Depends(require_permission("articles.delete")),
    db: Session = Depends(get_db),
):
    """আর্কাইভ থেকে খসড়ায় ফেরানো।"""
    article = db.get(Article, article_id)
    if not article:
        raise HTTPException(status_code=404, detail="আর্টিকেল পাওয়া যায়নি")
    if article.status != "archived":
        raise HTTPException(status_code=400, detail="আর্টিকেলটি আর্কাইভে নেই")
    record_status(db, article, "draft", user.id, "আর্কাইভ থেকে পুনরুদ্ধার")
    article.status = "draft"
    db.commit()
    db.refresh(article)
    return article


@router.post("/{article_id}/duplicate", response_model=ArticleOut, status_code=201)
def duplicate_article(
    article_id: int,
    user: User = Depends(require_permission("articles.create")),
    db: Session = Depends(get_db),
):
    """একই কনটেন্টে নতুন খসড়া (ব্লকসহ) — ফলো-আপ বা টেমপ্লেট হিসেবে কাজে লাগে।"""
    src = db.scalar(select(Article).where(Article.id == article_id).options(selectinload(Article.blocks)))
    if not src:
        raise HTTPException(status_code=404, detail="আর্টিকেল পাওয়া যায়নি")
    base = f"{src.slug}-copy"
    slug, n = base, 2
    while db.scalar(select(Article.id).where(Article.slug == slug)):
        slug, n = f"{base}-{n}", n + 1
    new = Article(
        headline=f"{src.headline} (কপি)", sub_headline=src.sub_headline, slug=slug, kicker=src.kicker,
        excerpt=src.excerpt, location=src.location, rich_content=src.rich_content,
        primary_category_id=src.primary_category_id, locale=src.locale, created_by=user.id, desk_id=src.desk_id,
    )
    db.add(new)
    db.flush()
    db.add(ArticleAuthor(article_id=new.id, user_id=user.id, is_primary=True))
    for b in src.blocks:
        db.add(ArticleBlock(article_id=new.id, block_type=b.block_type, content=b.content, sort_order=b.sort_order, is_visible=b.is_visible))
    record_status(db, new, "draft", user.id, f"#{src.id} থেকে কপি", from_status=None)
    db.commit()
    db.refresh(new)
    return new
