"""
Module 19 — Revenue Analytics & Attribution
Role: admin (রেভিনিউ অ্যাট্রিবিউশন ড্যাশবোর্ড, পারফরম্যান্স রিপোর্ট)
"""
from datetime import date, datetime, timedelta, timezone

from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.api.deps import get_db
from app.models.analytics import ReadHistory
from app.models.article import Article
from app.models.revenue import ContentPerformanceSnapshot, RevenueAttribution
from app.schemas.revenue import SnapshotOut, TopArticleRevenueOut

router = APIRouter()


def _utcnow() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


@router.get("/top-articles", response_model=list[TopArticleRevenueOut])
def top_articles_by_revenue(days: int = 30, limit: int = 10, db: Session = Depends(get_db)):
    """
    "কোন আর্টিকেল সবচেয়ে বেশি সাবস্ক্রিপশন-রেভিনিউ এনেছে" -- দেখো Query নোট,
    Part B-১২.২ (এই একই প্যাটার্ন — JOIN + GROUP BY + দুই aggregate function)।
    """
    since = _utcnow() - timedelta(days=days)
    stmt = (
        select(
            Article.id.label("article_id"),
            Article.headline,
            func.count(RevenueAttribution.id).label("conversions"),
            func.sum(RevenueAttribution.attributed_revenue).label("total_revenue"),
        )
        .join(Article, RevenueAttribution.source_article_id == Article.id)
        .where(
            RevenueAttribution.attribution_source == "article_paywall",
            RevenueAttribution.created_at >= since,
        )
        .group_by(Article.id, Article.headline)
        .order_by(func.sum(RevenueAttribution.attributed_revenue).desc())
        .limit(limit)
    )
    rows = db.execute(stmt).all()
    return [
        TopArticleRevenueOut(
            article_id=r.article_id, headline=r.headline,
            conversions=r.conversions, total_revenue=float(r.total_revenue),
        )
        for r in rows
    ]


@router.post("/snapshots/generate", response_model=list[SnapshotOut])
def generate_snapshots(snapshot_date: date, db: Session = Depends(get_db)):
    """
    নির্দিষ্ট তারিখের read_histories থেকে agregate করে content_performance_snapshots
    টেবিলে ছোট, দ্রুত-কোয়েরিযোগ্য রেকর্ড তৈরি করে (দেখো Query নোট, ১৯.৭ — nightly
    aggregation প্যাটার্ন, প্রোডাকশনে এটা scheduled job হিসেবে চলে)।
    """
    day_start = datetime.combine(snapshot_date, datetime.min.time())
    day_end = day_start + timedelta(days=1)

    stmt = (
        select(
            ReadHistory.article_id,
            func.count(ReadHistory.id).label("total_views"),
            func.count(func.distinct(ReadHistory.user_id)).label("unique_views"),
        )
        .where(ReadHistory.read_at >= day_start, ReadHistory.read_at < day_end)
        .group_by(ReadHistory.article_id)
    )
    rows = db.execute(stmt).all()

    snapshots = []
    for r in rows:
        existing = db.scalar(
            select(ContentPerformanceSnapshot).where(
                ContentPerformanceSnapshot.article_id == r.article_id,
                ContentPerformanceSnapshot.snapshot_date == snapshot_date,
            )
        )
        if existing:
            existing.total_views = r.total_views
            existing.unique_views = r.unique_views
            snapshots.append(existing)
        else:
            snap = ContentPerformanceSnapshot(
                article_id=r.article_id,
                snapshot_date=snapshot_date,
                total_views=r.total_views,
                unique_views=r.unique_views,
                created_at=_utcnow(),
            )
            db.add(snap)
            snapshots.append(snap)

    db.commit()
    for s in snapshots:
        db.refresh(s)
    return snapshots


@router.get("/snapshots", response_model=list[SnapshotOut])
def list_snapshots(article_id: int, db: Session = Depends(get_db)):
    stmt = select(ContentPerformanceSnapshot).where(
        ContentPerformanceSnapshot.article_id == article_id
    ).order_by(ContentPerformanceSnapshot.snapshot_date)
    return list(db.scalars(stmt))