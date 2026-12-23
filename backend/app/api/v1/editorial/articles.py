"""Module 6 — Core Editorial Engine (CMS), Role: editorial"""
from datetime import datetime, timedelta, timezone
from pydantic import BaseModel

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.api.deps import get_current_user, get_db
from app.models.taxonomy import Category, Tag
from app.models.user import User
from app.models.article import Article, ArticleAuthor, ArticleBlock, ArticleTranslation, ContentEmbargo, EditorialLock
from app.schemas.article import (
    ArticleAuthorAssignIn, ArticleAuthorOut, ArticleBlockCreate, ArticleBlockOut,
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


@router.post("/", response_model=ArticleOut, status_code=status.HTTP_201_CREATED)
def create_article(payload: ArticleCreate, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    existing = db.scalar(select(Article).where(Article.slug == payload.slug))
    if existing:
        raise HTTPException(status_code=400, detail="এই slug দিয়ে আর্টিকেল আগে থেকেই আছে")
    category = db.scalar(select(Category).where(Category.id == payload.primary_category_id))
    if not category:
        raise HTTPException(status_code=404, detail="ক্যাটাগরি পাওয়া যায়নি")
    article = Article(**payload.model_dump(), created_by=current_user.id)
    db.add(article)
    db.flush()
    db.add(ArticleAuthor(article_id=article.id, user_id=current_user.id, is_primary=True))
    db.commit()
    db.refresh(article)
    return article


@router.get("/{article_id}", response_model=ArticleOut)
def get_article_editorial(article_id: int, db: Session = Depends(get_db)):
    stmt = select(Article).where(Article.id == article_id).options(
        selectinload(Article.blocks), selectinload(Article.authors)
    )
    article = db.scalar(stmt)
    if not article:
        raise HTTPException(status_code=404, detail="আর্টিকেল পাওয়া যায়নি")
    return article

@router.get("/", response_model=list[ArticleListOut])
def list_editorial_articles(
    status_filter: str | None = None,
    assigned_editor_id: int | None = None,
    db: Session = Depends(get_db),
):
    """
    Review Queue-এর জন্য মূল endpoint -- status_filter="in_review" দিয়ে
    কল করলে সব রিভিউ-অপেক্ষমাণ আর্টিকেল পাওয়া যায় (journalist সাবমিট করার পর
    যেগুলো এখানে জমা হয়)। assigned_editor_id দিয়ে একজন নির্দিষ্ট এডিটরকে
    দেওয়া কাজও ফিল্টার করা যায়।
    """
    stmt = select(Article)
    if status_filter:
        stmt = stmt.where(Article.status == status_filter)
    if assigned_editor_id:
        stmt = stmt.where(Article.assigned_editor_id == assigned_editor_id)
    stmt = stmt.order_by(Article.created_at.desc())
    return list(db.scalars(stmt))


@router.patch("/{article_id}", response_model=ArticleOut)
def update_article(article_id: int, payload: ArticleUpdate, db: Session = Depends(get_db)):
    article = db.scalar(select(Article).where(Article.id == article_id))
    if not article:
        raise HTTPException(status_code=404, detail="আর্টিকেল পাওয়া যায়নি")
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(article, field, value)
    db.commit()
    db.refresh(article)
    return article


@router.post("/{article_id}/publish", response_model=ArticleOut)
def publish_article(
    article_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if current_user.is_journalist:
        raise HTTPException(
            status_code=403,
            detail="সাংবাদিকরা সরাসরি প্রকাশ করতে পারবেন না — রিভিউতে জমা দাও, এডিটোরিয়াল টিম প্রকাশ করবে।",
        )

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

    article.status = "published"
    article.published_at = _utcnow()
    db.commit()
    db.refresh(article)
    return article

@router.delete("/{article_id}", status_code=status.HTTP_204_NO_CONTENT)
def archive_article(article_id: int, db: Session = Depends(get_db)):
    article = db.scalar(select(Article).where(Article.id == article_id))
    if not article:
        raise HTTPException(status_code=404, detail="আর্টিকেল পাওয়া যায়নি")
    article.status = "archived"
    db.commit()


@router.post("/{article_id}/blocks", response_model=ArticleBlockOut, status_code=201)
def add_block(article_id: int, payload: ArticleBlockCreate, db: Session = Depends(get_db)):
    article = db.scalar(select(Article).where(Article.id == article_id))
    if not article:
        raise HTTPException(status_code=404, detail="আর্টিকেল পাওয়া যায়নি")
    block = ArticleBlock(article_id=article_id, **payload.model_dump())
    db.add(block)
    db.commit()
    db.refresh(block)
    return block


@router.put("/{article_id}/blocks/reorder", status_code=204)
def reorder_blocks(article_id: int, payload: BlockReorderIn, db: Session = Depends(get_db)):
    for order, block_id in enumerate(payload.block_ids_in_order):
        block = db.scalar(select(ArticleBlock).where(ArticleBlock.id == block_id, ArticleBlock.article_id == article_id))
        if block:
            block.sort_order = order
    db.commit()


@router.delete("/{article_id}/blocks/{block_id}", status_code=204)
def delete_block(article_id: int, block_id: int, db: Session = Depends(get_db)):
    block = db.scalar(select(ArticleBlock).where(ArticleBlock.id == block_id, ArticleBlock.article_id == article_id))
    if not block:
        raise HTTPException(status_code=404, detail="ব্লক পাওয়া যায়নি")
    db.delete(block)
    db.commit()


@router.put("/{article_id}/tags", response_model=ArticleOut)
def set_article_tags(article_id: int, payload: TagAssignIn, db: Session = Depends(get_db)):
    article = db.scalar(select(Article).where(Article.id == article_id))
    if not article:
        raise HTTPException(status_code=404, detail="আর্টিকেল পাওয়া যায়নি")
    tags = list(db.scalars(select(Tag).where(Tag.id.in_(payload.tag_ids))))
    article.tags = tags
    db.commit()
    db.refresh(article)
    return article


@router.post("/{article_id}/authors", response_model=ArticleAuthorOut, status_code=201)
def add_author(article_id: int, payload: ArticleAuthorAssignIn, db: Session = Depends(get_db)):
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
    current_user: User = Depends(get_current_user),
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
def lift_embargo(article_id: int, embargo_id: int, db: Session = Depends(get_db)):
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
def upsert_seo_metadata(article_id: int, payload: SeoMetadataUpsertIn, db: Session = Depends(get_db)):
    article = db.scalar(select(Article).where(Article.id == article_id))
    if not article:
        raise HTTPException(status_code=404, detail="আর্টিকেল পাওয়া যায়নি")

    seo = db.scalar(
        select(SeoMetadata).where(
            SeoMetadata.seoable_id == article_id, SeoMetadata.seoable_type == "Article"
        )
    )
    if seo:
        for field, value in payload.model_dump().items():
            setattr(seo, field, value)
    else:
        seo = SeoMetadata(seoable_id=article_id, seoable_type="Article", **payload.model_dump())
        db.add(seo)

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


@router.post("/{article_id}/submit-for-review", response_model=ArticleOut)
def submit_for_review(article_id: int, db: Session = Depends(get_db)):
    article = db.scalar(select(Article).where(Article.id == article_id))
    if not article:
        raise HTTPException(status_code=404, detail="আর্টিকেল পাওয়া যায়নি")
    if article.status != "draft":
        raise HTTPException(status_code=400, detail="শুধু draft আর্টিকেল রিভিউতে পাঠানো যায়")
    article.status = "in_review"
    db.commit()
    db.refresh(article)
    return article


@router.post("/{article_id}/schedule", response_model=ArticleOut)
def schedule_article(article_id: int, payload: ScheduleIn, db: Session = Depends(get_db)):
    """
    সততার নোট: এই endpoint শুধু status="scheduled" ও scheduled_at সেট করে --
    বাস্তবে নির্দিষ্ট সময়ে অটো-পাবলিশ করার জন্য একটা background scheduler/cron
    job লাগবে (Celery beat বা APScheduler) যেটা এই স্ক্যাফোল্ডে নেই। আপাতত
    scheduled আর্টিকেল ম্যানুয়ালি publish() কল না করা পর্যন্ত পাবলিশ হবে না।
    """
    article = db.scalar(select(Article).where(Article.id == article_id))
    if not article:
        raise HTTPException(status_code=404, detail="আর্টিকেল পাওয়া যায়নি")
    if article.status == "published":
        raise HTTPException(status_code=400, detail="ইতিমধ্যে প্রকাশিত আর্টিকেল শিডিউল করা যায় না")

    article.status = "scheduled"
    article.scheduled_at = payload.scheduled_at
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

VALID_TRANSITIONS = {
    "draft": ["in_review"],
    "in_review": ["fact_checking", "approved", "draft"],
    "fact_checking": ["approved", "in_review"],
    "approved": ["published", "scheduled", "in_review"],
    "scheduled": ["approved"],   # unschedule
}


@router.post("/{article_id}/transition", response_model=ArticleOut)
def transition_status(article_id: int, new_status: str, db: Session = Depends(get_db)):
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
    article.status = new_status
    db.commit()
    db.refresh(article)
    return article


@router.post("/{article_id}/assign-editor", response_model=ArticleOut)
def assign_editor(article_id: int, editor_id: int, db: Session = Depends(get_db)):
    article = db.scalar(select(Article).where(Article.id == article_id))
    if not article:
        raise HTTPException(status_code=404, detail="আর্টিকেল পাওয়া যায়নি")
    editor = db.scalar(select(User).where(User.id == editor_id))
    if not editor:
        raise HTTPException(status_code=404, detail="এডিটর পাওয়া যায়নি")
    article.assigned_editor_id = editor_id
    db.commit()
    db.refresh(article)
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
def remove_author(article_id: int, user_id: int, db: Session = Depends(get_db)):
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
def rollback_to_revision(article_id: int, revision_id: int, db: Session = Depends(get_db)):
    """
    রোলব্যাক করার আগে বর্তমান অবস্থারও একটা স্ন্যাপশট নেওয়া হয় (revision_type=
    "rollback" হিসেবে চিহ্নিত) -- যাতে রোলব্যাকও নিজেই আরেকটা ইতিহাসের পয়েন্ট
    হয়ে যায়, ডেটা হারিয়ে না যায়।
    """
    article = db.scalar(select(Article).where(Article.id == article_id))
    if not article:
        raise HTTPException(status_code=404, detail="আর্টিকেল পাওয়া যায়নি")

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
            editor_id=article.created_by,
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

    article.rich_content = revision.diff_data.get("rich_content")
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
    comment = ArticleEditorialComment(
        article_id=article_id,
        comment_key=payload.comment_key,
        author_id=current_user.id,
        body=payload.body,
        created_at=_utcnow(),
    )
    db.add(comment)
    db.commit()
    db.refresh(comment)
    return comment


@router.get("/{article_id}/comments", response_model=list[EditorialCommentOut])
def list_editorial_comments(article_id: int, db: Session = Depends(get_db)):
    """
    সব থ্রেডের সব বার্তা ফ্ল্যাট লিস্টে রিটার্ন করে -- ফ্রন্টএন্ড
    comment_key দিয়ে group করে নেয়।
    """
    stmt = select(ArticleEditorialComment).where(
        ArticleEditorialComment.article_id == article_id
    ).order_by(ArticleEditorialComment.created_at)
    return list(db.scalars(stmt))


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
    user=Depends(get_current_user),
):
    if user.is_journalist:
        raise HTTPException(403, "জার্নালিস্ট শিডিউল করতে পারবেন না")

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

    article.status = "scheduled"
    article.scheduled_at = when_utc.replace(tzinfo=None)  # DB-তে naive UTC
    db.commit()
    return {"id": article.id, "status": article.status, "scheduled_at": article.scheduled_at}


@router.post("/{article_id}/unschedule")
def unschedule_article(
    article_id: int,
    db: Session = Depends(get_db),
    user=Depends(get_current_user),
):
    if user.is_journalist:
        raise HTTPException(403, "অনুমতি নেই")
    article = db.get(Article, article_id)
    if not article or article.status != "scheduled":
        raise HTTPException(400, "আর্টিকেলটি scheduled অবস্থায় নেই")
    article.status = "approved"
    article.scheduled_at = None
    db.commit()
    return {"id": article.id, "status": article.status}