import asyncio
import logging
from datetime import datetime, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db.session import SessionLocal
from app.models.article import Article, ArticleStatusHistory, ContentEmbargo
from app.services.desks import apply_holder

log = logging.getLogger("scheduler")
INTERVAL_SECONDS = 30
BATCH = 50


def publish_due_articles(db: Session | None = None) -> int:
    """সময় হয়ে যাওয়া scheduled আর্টিকেল publish করে। কয়টা publish হলো তা ফেরত দেয়।"""
    now = datetime.now(timezone.utc).replace(tzinfo=None)

    def _run(session: Session) -> int:
        stmt = (
            select(Article)
            .where(Article.status == "scheduled", Article.scheduled_at <= now)
            .order_by(Article.scheduled_at)
            .limit(BATCH)
            .with_for_update(skip_locked=True)  # multi-worker safe
        )
        articles = list(session.scalars(stmt))
        published = []
        for a in articles:
            # সক্রিয় এমবার্গো থাকলে প্রকাশ হবে না (নিজে প্রকাশের পথে যেভাবে আটকায়)
            embargo = session.scalar(
                select(ContentEmbargo.id).where(
                    ContentEmbargo.article_id == a.id,
                    ContentEmbargo.lifted_at.is_(None),
                    ContentEmbargo.embargo_until > now,
                ).limit(1)
            )
            if embargo:
                continue
            session.add(ArticleStatusHistory(
                article_id=a.id, from_status="scheduled", to_status="published",
                changed_by=None, note="শিডিউল অনুযায়ী স্বয়ংক্রিয় প্রকাশ",
            ))
            a.status = "published"
            apply_holder(session, a, "published")
            a.published_at = a.scheduled_at or now
            published.append(a)
        articles = published
        session.commit()

        if articles:
            log.info("auto-published %d article(s): %s", len(articles), [a.id for a in articles])
        return len(articles)

    if db is not None:
        return _run(db)
    with SessionLocal() as session:
        return _run(session)


_last_purge: list[float] = [0.0]


def _purge_trash() -> None:
    """দিনে একবার রিসাইকেল বিনের মেয়াদোত্তীর্ণ রেকর্ড স্থায়ীভাবে মোছে।"""
    import time

    if time.time() - _last_purge[0] < 86400:
        return
    _last_purge[0] = time.time()
    from app.services.trash import purge_expired

    with SessionLocal() as session:
        purge_expired(session)


def _cleanup_transcriptions() -> None:
    from app.services.transcribe import cleanup_expired

    cleanup_expired()


def _flush_views() -> None:
    from app.services.views import flush_views

    with SessionLocal() as session:
        flush_views(session)


_last_flush: list[float] = [0.0]


async def scheduler_loop(stop: asyncio.Event) -> None:
    from app.core.config import settings

    if settings.CELERY_ENABLED:
        log.info("CELERY_ENABLED=true — ব্যাকগ্রাউন্ড কাজ Celery beat/worker চালাবে")
        return
    import time

    while not stop.is_set():
        try:
            # সিঙ্ক্রোনাস DB কাজ আলাদা থ্রেডে চালানো হচ্ছে যাতে FastAPI-এর ইভেন্ট লুপ ব্লক না হয়
            await asyncio.to_thread(publish_due_articles)
            await asyncio.to_thread(_purge_trash)
            await asyncio.to_thread(_cleanup_transcriptions)
            if time.time() - _last_flush[0] >= settings.VIEW_FLUSH_SECONDS:
                _last_flush[0] = time.time()
                await asyncio.to_thread(_flush_views)
        except Exception:
            log.exception("scheduler tick failed")
        try:
            await asyncio.wait_for(stop.wait(), timeout=INTERVAL_SECONDS)
        except asyncio.TimeoutError:
            pass
