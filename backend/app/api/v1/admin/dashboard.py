"""
অ্যাডমিন/নিউজরুম ড্যাশবোর্ডের সারাংশ -- একটাই endpoint, যাতে ফ্রন্টএন্ডকে
একাধিক কল করতে না হয়। (SYNC: Session + def)
"""
from datetime import datetime, time, timedelta, timezone

from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.api.deps import get_db, require_any_permission
from app.models.analytics import ReadHistory
from app.models.article import Article
from app.models.billing import Subscription
from app.models.compliance import ActivityLog
from app.models.user import User

router = APIRouter()


class QueueItem(BaseModel):
    id: int
    headline: str
    byline: str | None = None
    status: str
    created_at: datetime


class ActivityItem(BaseModel):
    id: int
    action: str
    entity_type: str
    entity_id: int
    created_at: datetime


class DashboardSummary(BaseModel):
    readers_today: int
    published_today: int
    in_review: int
    new_subscribers_7d: int
    new_users_7d: int
    queue: list[QueueItem]
    activity: list[ActivityItem]


def _utcnow() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


@router.get("/summary", response_model=DashboardSummary)
def dashboard_summary(
    db: Session = Depends(get_db),
    _user: User = Depends(
        require_any_permission("editorial.access", "analytics.view", "users.manage")
    ),
):
    now = _utcnow()
    day_start = datetime.combine(now.date(), time.min)
    week_ago = now - timedelta(days=7)

    readers_today = db.scalar(
        select(func.count()).select_from(ReadHistory).where(ReadHistory.read_at >= day_start)
    ) or 0
    published_today = db.scalar(
        select(func.count()).select_from(Article).where(
            Article.status == "published", Article.published_at >= day_start
        )
    ) or 0
    in_review = db.scalar(
        select(func.count()).select_from(Article).where(
            Article.status.in_(["in_review", "fact_checking"])
        )
    ) or 0
    new_subs = db.scalar(
        select(func.count()).select_from(Subscription).where(Subscription.created_at >= week_ago)
    ) or 0
    new_users = db.scalar(
        select(func.count()).select_from(User).where(User.created_at >= week_ago)
    ) or 0

    queue_rows = db.scalars(
        select(Article)
        .where(Article.status.in_(["in_review", "fact_checking"]))
        .order_by(Article.created_at.desc())
        .limit(6)
    )
    queue = [
        QueueItem(
            id=a.id,
            headline=a.headline,
            byline=a.custom_byline,
            status=a.status,
            created_at=a.created_at,
        )
        for a in queue_rows
    ]
    logs = db.scalars(select(ActivityLog).order_by(ActivityLog.created_at.desc()).limit(6))
    activity = [
        ActivityItem(
            id=l.id, action=l.action, entity_type=l.entity_type,
            entity_id=l.entity_id, created_at=l.created_at,
        )
        for l in logs
    ]
    return DashboardSummary(
        readers_today=readers_today,
        published_today=published_today,
        in_review=in_review,
        new_subscribers_7d=new_subs,
        new_users_7d=new_users,
        queue=queue,
        activity=activity,
    )
