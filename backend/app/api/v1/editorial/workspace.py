"""
নিউজরুম ওয়ার্কস্পেস — সাংবাদিক/এডিটরের ড্যাশবোর্ড ও পেজিনেশনসহ আর্টিকেল তালিকা।
Role: editorial (editorial.access)
"""
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_db
from app.models.article import Article, ArticleAuthor
from app.models.newsroom import EditorialAssignment, StoryPitch
from app.models.user import User
from app.schemas.article import ArticleListOut

router = APIRouter()

STATUSES = ["draft", "in_review", "fact_checking", "approved", "scheduled", "published", "archived"]


def _utcnow() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


def _mine_clause(user: User):
    authored = select(ArticleAuthor.article_id).where(ArticleAuthor.user_id == user.id)
    return or_(Article.created_by == user.id, Article.id.in_(authored))


def _is_desk(user: User) -> bool:
    return user.has_permission("articles.review") or user.has_permission("articles.edit_any")


class PagedArticles(BaseModel):
    items: list[ArticleListOut]
    total: int
    skip: int
    limit: int


@router.get("/summary")
def workspace_summary(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """ড্যাশবোর্ড: আমার লেখার অবস্থা, অ্যাসাইনমেন্ট, পিচ — এডিটর হলে ডেস্ক কিউও।"""
    now = _utcnow()
    month_start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)

    rows = db.execute(
        select(Article.status, func.count(Article.id)).where(_mine_clause(current_user)).group_by(Article.status)
    ).all()
    mine = {s: 0 for s in STATUSES}
    mine.update({s: c for s, c in rows})

    views = db.scalar(
        select(func.coalesce(func.sum(Article.view_count), 0)).where(_mine_clause(current_user), Article.status == "published")
    ) or 0
    published_month = db.scalar(
        select(func.count(Article.id)).where(
            _mine_clause(current_user), Article.status == "published", Article.published_at >= month_start
        )
    ) or 0

    my_asg = select(EditorialAssignment).where(EditorialAssignment.assigned_to == current_user.id)
    active = db.scalar(select(func.count()).select_from(my_asg.where(EditorialAssignment.status == "active").subquery())) or 0
    overdue = db.scalar(
        select(func.count()).select_from(
            my_asg.where(EditorialAssignment.status == "active", EditorialAssignment.deadline < now).subquery()
        )
    ) or 0
    done = db.scalar(select(func.count()).select_from(my_asg.where(EditorialAssignment.status == "completed").subquery())) or 0

    pitch_rows = db.execute(
        select(StoryPitch.status, func.count(StoryPitch.id)).where(StoryPitch.pitched_by == current_user.id).group_by(StoryPitch.status)
    ).all()

    out = {
        "articles": mine,
        "total_articles": sum(mine.values()),
        "published_this_month": published_month,
        "total_views": int(views),
        "assignments": {"active": active, "overdue": overdue, "completed": done},
        "pitches": {s: c for s, c in pitch_rows},
        "desk": None,
    }

    if _is_desk(current_user):
        qrows = db.execute(
            select(Article.status, func.count(Article.id))
            .where(Article.status.in_(["in_review", "fact_checking", "approved", "scheduled"]))
            .group_by(Article.status)
        ).all()
        queue = {s: 0 for s in ["in_review", "fact_checking", "approved", "scheduled"]}
        queue.update({s: c for s, c in qrows})
        asg_overdue = db.scalar(
            select(func.count(EditorialAssignment.id)).where(
                EditorialAssignment.status == "active", EditorialAssignment.deadline < now
            )
        ) or 0
        pending_pitches = db.scalar(select(func.count(StoryPitch.id)).where(StoryPitch.status == "pending")) or 0
        out["desk"] = {
            "queue": queue,
            "assignments_overdue": asg_overdue,
            "pending_pitches": pending_pitches,
            "assigned_to_me": db.scalar(
                select(func.count(Article.id)).where(
                    Article.assigned_editor_id == current_user.id, Article.status.in_(["in_review", "fact_checking"])
                )
            ) or 0,
        }
    return out


@router.get("/articles", response_model=PagedArticles)
def workspace_articles(
    scope: str = Query("mine", pattern="^(mine|all)$"),
    status_filter: str | None = None,
    q: str | None = None,
    category_id: int | None = None,
    author_id: int | None = None,
    assigned_to_me: bool = False,
    sort: str = Query("updated", pattern="^(updated|newest|views|published)$"),
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """পেজিনেশনসহ তালিকা। scope=all শুধু ডেস্ক-ভূমিকার (review/edit_any); সাংবাদিক সবসময় শুধু নিজের লেখা দেখে।"""
    stmt = select(Article)
    if scope == "all" and _is_desk(current_user):
        pass
    else:
        stmt = stmt.where(_mine_clause(current_user))
    if status_filter:
        stmt = stmt.where(Article.status == status_filter)
    if category_id:
        stmt = stmt.where(Article.primary_category_id == category_id)
    if author_id:
        stmt = stmt.where(Article.id.in_(select(ArticleAuthor.article_id).where(ArticleAuthor.user_id == author_id)))
    if assigned_to_me:
        stmt = stmt.where(Article.assigned_editor_id == current_user.id)
    if q and q.strip():
        like = f"%{q.strip()}%"
        stmt = stmt.where(or_(Article.headline.like(like), Article.slug.like(like), Article.kicker.like(like)))

    total = db.scalar(select(func.count()).select_from(stmt.subquery())) or 0
    order = {
        "updated": Article.updated_at.desc(),
        "newest": Article.created_at.desc(),
        "views": Article.view_count.desc(),
        "published": Article.published_at.desc(),
    }[sort]
    items = list(db.scalars(stmt.order_by(order, Article.id.desc()).offset(skip).limit(limit)))
    from app.services import desks as desk_svc
    desk_svc.attach_desk_info(db, items)
    return {"items": items, "total": total, "skip": skip, "limit": limit}
