import asyncio
import logging
from datetime import datetime, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db.session import SessionLocal
from app.models.article import Article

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
        for a in articles:
            a.status = "published"
            a.published_at = a.scheduled_at or now
        session.commit()

        if articles:
            log.info("auto-published %d article(s): %s", len(articles), [a.id for a in articles])
        return len(articles)

    if db is not None:
        return _run(db)
    with SessionLocal() as session:
        return _run(session)


async def scheduler_loop(stop: asyncio.Event) -> None:
    while not stop.is_set():
        try:
            # সিঙ্ক্রোনাস DB কাজ আলাদা থ্রেডে চালানো হচ্ছে যাতে FastAPI-এর ইভেন্ট লুপ ব্লক না হয়
            await asyncio.to_thread(publish_due_articles)
        except Exception:
            log.exception("scheduler tick failed")
        try:
            await asyncio.wait_for(stop.wait(), timeout=INTERVAL_SECONDS)
        except asyncio.TimeoutError:
            pass
