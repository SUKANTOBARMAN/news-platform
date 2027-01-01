"""ডেস্ক ম্যানেজমেন্ট: "বল কার কোর্টে" (holder), বিলম্ব, যাত্রাপথ, ক্যাটাগরি→ডেস্ক।

holder_role: author (লেখক) | editor (সম্পাদক) | publisher (প্রকাশক-দল) | system (শিডিউল) | None (প্রকাশিত/আর্কাইভ)
commit কলারের দায়িত্ব।
"""
from datetime import datetime, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.article import Article, ArticleStatusHistory
from app.models.newsroom import EditorialDesk, EditorialDeskCategory, EditorialDeskMember
from app.models.user import User

REVIEW_STATUSES = ("in_review", "fact_checking")
ACTIVE_STATUSES = ("draft", "in_review", "fact_checking", "approved", "scheduled")
ROLE_LABEL = {"author": "লেখক", "editor": "সম্পাদক", "publisher": "প্রকাশক-দল", "system": "সিস্টেম"}


def utcnow() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


def desk_for_category(db: Session, category_id: int | None) -> int | None:
    if not category_id:
        return None
    return db.scalar(
        select(EditorialDeskCategory.desk_id)
        .join(EditorialDesk, EditorialDesk.id == EditorialDeskCategory.desk_id)
        .where(EditorialDeskCategory.category_id == category_id, EditorialDesk.is_active.is_(True))
    )


def desk_head_id(db: Session, desk_id: int | None) -> int | None:
    if not desk_id:
        return None
    return db.scalar(
        select(EditorialDeskMember.user_id)
        .where(EditorialDeskMember.desk_id == desk_id, EditorialDeskMember.role == "head")
        .order_by(EditorialDeskMember.id)
        .limit(1)
    )


def apply_holder(db: Session, article: Article, to_status: str) -> None:
    """স্ট্যাটাস to_status-এ যাচ্ছে — এখন লেখাটি কার কাছে তা বসায় (record_status থেকে ডাকা হয়)।"""
    if to_status == "draft":
        article.holder_role, article.holder_id = "author", article.created_by
    elif to_status in REVIEW_STATUSES:
        article.holder_role = "editor"
        article.holder_id = article.assigned_editor_id or desk_head_id(db, article.desk_id)
    elif to_status == "approved":
        article.holder_role, article.holder_id = "publisher", None
    elif to_status == "scheduled":
        article.holder_role, article.holder_id = "system", None
    else:
        article.holder_role, article.holder_id = None, None
    article.holder_since = utcnow()


def refresh_editor_holder(db: Session, article: Article) -> None:
    """সম্পাদক পুনর্নির্ধারণ হলে — রিভিউ-ধাপে থাকলে holder বদলায় (সময় রিসেট হয় না নয়, নতুন হাতে নতুন সময়)।"""
    if article.status in REVIEW_STATUSES:
        article.holder_role = "editor"
        article.holder_id = article.assigned_editor_id or desk_head_id(db, article.desk_id)
        article.holder_since = utcnow()


def sla_hours(desk: EditorialDesk | None, status: str) -> int | None:
    if status in REVIEW_STATUSES:
        return desk.review_sla_hours if desk else 4
    if status == "approved":
        return desk.approve_sla_hours if desk else 2
    return None


def is_overdue(article: Article, desk: EditorialDesk | None, now: datetime) -> bool:
    limit = sla_hours(desk, article.status)
    if not limit or not article.holder_since:
        return False
    return (now - article.holder_since).total_seconds() > limit * 3600


def trail_for(article: Article) -> list[dict]:
    """লেখক → সম্পাদক → প্রকাশক রেখা: প্রতিটি ধাপ done|current|todo"""
    order = ["author", "editor", "publisher"]
    labels = {"author": "লেখক", "editor": "সম্পাদক", "publisher": "প্রকাশক"}
    role = article.holder_role
    if article.status in ("published", "archived") or role is None:
        cur = 3 if article.status == "published" else -1
    else:
        cur = order.index("publisher" if role == "system" else role)
    out = []
    for i, k in enumerate(order):
        state = "done" if i < cur else ("current" if i == cur else "todo")
        out.append({"key": k, "label": labels[k], "state": state})
    return out


def attach_desk_info(db: Session, articles: list[Article]) -> None:
    """তালিকার লেখাগুলোতে desk_name, holder_name, overdue, returned_note, trail বসায় (৩টি কুয়েরিতে)।"""
    if not articles:
        return
    now = utcnow()
    desk_ids = {a.desk_id for a in articles if a.desk_id}
    desks = {d.id: d for d in db.scalars(select(EditorialDesk).where(EditorialDesk.id.in_(desk_ids)))} if desk_ids else {}
    uids = {a.holder_id for a in articles if a.holder_id}
    names = {}
    if uids:
        names = {u.id: f"{u.first_name} {u.last_name}".strip() for u in db.scalars(select(User).where(User.id.in_(uids)))}
    drafts = [a.id for a in articles if a.status == "draft"]
    returned: dict[int, str | None] = {}
    if drafts:
        seen: set[int] = set()
        rows = db.execute(
            select(ArticleStatusHistory.article_id, ArticleStatusHistory.from_status, ArticleStatusHistory.to_status, ArticleStatusHistory.note)
            .where(ArticleStatusHistory.article_id.in_(drafts))
            .order_by(ArticleStatusHistory.id.desc())
        )
        for aid, frm, to, note in rows:
            if aid in seen:
                continue
            seen.add(aid)
            if to == "draft" and frm in ("in_review", "fact_checking", "approved"):
                returned[aid] = note or ""
    for a in articles:
        desk = desks.get(a.desk_id)
        a.desk_name = desk.name if desk else None
        a.holder_name = names.get(a.holder_id) if a.holder_id else None
        a.overdue = is_overdue(a, desk, now)
        a.returned_note = returned.get(a.id)
        a.trail = trail_for(a)
