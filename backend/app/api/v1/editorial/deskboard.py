"""ডেস্কবোর্ড: ওভারভিউ, পাইপলাইন (কানবান), সদস্য, ক্যাটাগরি-ম্যাপ, কার্যক্রম।

দৃশ্যমানতা: newsroom.manage / articles.review থাকলে সব ডেস্ক; নইলে শুধু নিজে যে ডেস্কের সদস্য।
সদস্য/ক্যাটাগরি বদল: newsroom.manage বা ওই ডেস্কের head।
"""
from datetime import timedelta

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_db
from app.models.article import Article, ArticleStatusHistory
from app.models.newsroom import DESK_ROLES, EditorialDesk, EditorialDeskCategory, EditorialDeskMember
from app.models.taxonomy import Category
from app.models.user import User
from app.schemas.article import ArticleListOut
from app.services import desks as svc

router = APIRouter()

COLUMNS = ("draft", "in_review", "approved", "scheduled", "published_today")
COLUMN_LIMIT = 40


def _name(u: User | None) -> str | None:
    return f"{u.first_name} {u.last_name}".strip() if u else None


def _sees_all(user: User) -> bool:
    return user.has_permission("newsroom.manage") or user.has_permission("articles.review")


def _my_desk_ids(db: Session, user: User) -> set[int]:
    return set(db.scalars(select(EditorialDeskMember.desk_id).where(EditorialDeskMember.user_id == user.id)))


def _desk_or_404(db: Session, desk_id: int) -> EditorialDesk:
    d = db.get(EditorialDesk, desk_id)
    if not d:
        raise HTTPException(status_code=404, detail="ডেস্ক পাওয়া যায়নি")
    return d


def _require_visible(db: Session, desk_id: int, user: User) -> EditorialDesk:
    d = _desk_or_404(db, desk_id)
    if not _sees_all(user) and desk_id not in _my_desk_ids(db, user):
        raise HTTPException(status_code=403, detail="এই ডেস্ক দেখার অনুমতি নেই")
    return d


def _require_manage(db: Session, desk_id: int, user: User) -> EditorialDesk:
    d = _desk_or_404(db, desk_id)
    if user.has_permission("newsroom.manage"):
        return d
    is_head = db.scalar(select(EditorialDeskMember.id).where(
        EditorialDeskMember.desk_id == desk_id, EditorialDeskMember.user_id == user.id, EditorialDeskMember.role == "head"))
    if not is_head:
        raise HTTPException(status_code=403, detail="শুধু ডেস্কপ্রধান বা নিউজরুম-ম্যানেজার এটি করতে পারবেন")
    return d


def _column_of(a: Article, today_start) -> str | None:
    if a.status == "draft":
        return "draft"
    if a.status in svc.REVIEW_STATUSES:
        return "in_review"
    if a.status == "approved":
        return "approved"
    if a.status == "scheduled":
        return "scheduled"
    if a.status == "published" and a.published_at and a.published_at >= today_start:
        return "published_today"
    return None


def _desk_articles(db: Session, desk_id: int):
    now = svc.utcnow()
    today_start = now.replace(hour=0, minute=0, second=0, microsecond=0)
    stmt = select(Article).where(
        Article.desk_id == desk_id,
        (Article.status.in_(svc.ACTIVE_STATUSES)) | ((Article.status == "published") & (Article.published_at >= today_start)),
    )
    return list(db.scalars(stmt)), now, today_start


# ── ওভারভিউ ──

@router.get("/desks/overview")
def desks_overview(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    stmt = select(EditorialDesk).where(EditorialDesk.is_active.is_(True)).order_by(EditorialDesk.name)
    if not _sees_all(current_user):
        stmt = stmt.where(EditorialDesk.id.in_(_my_desk_ids(db, current_user) or {-1}))
    out = []
    for d in db.scalars(stmt):
        arts, now, today = _desk_articles(db, d.id)
        counts = {c: 0 for c in COLUMNS}
        overdue, oldest = 0, 0.0
        for a in arts:
            col = _column_of(a, today)
            if col:
                counts[col] += 1
            if svc.is_overdue(a, d, now):
                overdue += 1
            if a.status in (*svc.REVIEW_STATUSES, "approved") and a.holder_since:
                oldest = max(oldest, (now - a.holder_since).total_seconds() / 3600)
        head_id = svc.desk_head_id(db, d.id)
        head = db.get(User, head_id) if head_id else None
        out.append({
            "id": d.id, "name": d.name, "slug": d.slug,
            "head": {"id": head.id, "name": _name(head)} if head else None,
            "member_count": db.scalar(select(func.count(EditorialDeskMember.id)).where(EditorialDeskMember.desk_id == d.id)) or 0,
            "counts": counts, "overdue": overdue, "oldest_waiting_hours": round(oldest, 1),
            "review_sla_hours": d.review_sla_hours, "approve_sla_hours": d.approve_sla_hours,
        })
    return out


# ── ডেস্ক-বিস্তারিত ──

@router.get("/desks/{desk_id}/detail")
def desk_detail(desk_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    d = _require_visible(db, desk_id, current_user)
    arts, now, today = _desk_articles(db, desk_id)
    load: dict[int, int] = {}
    for a in arts:
        if a.holder_id and a.status in svc.ACTIVE_STATUSES:
            load[a.holder_id] = load.get(a.holder_id, 0) + 1
    members = []
    for m in db.scalars(select(EditorialDeskMember).where(EditorialDeskMember.desk_id == desk_id).order_by(EditorialDeskMember.id)):
        u = db.get(User, m.user_id)
        members.append({"id": m.id, "user_id": m.user_id, "name": _name(u), "email": u.email if u else None, "role": m.role, "holding": load.get(m.user_id, 0)})
    cats = [{"id": c.id, "name": c.name} for c in db.scalars(
        select(Category).join(EditorialDeskCategory, EditorialDeskCategory.category_id == Category.id).where(EditorialDeskCategory.desk_id == desk_id))]
    return {
        "id": d.id, "name": d.name, "slug": d.slug, "is_active": d.is_active,
        "review_sla_hours": d.review_sla_hours, "approve_sla_hours": d.approve_sla_hours,
        "members": members, "categories": cats,
        "can_manage": current_user.has_permission("newsroom.manage") or any(m["user_id"] == current_user.id and m["role"] == "head" for m in members),
    }


@router.get("/desks/{desk_id}/pipeline")
def desk_pipeline(
    desk_id: int,
    holder_id: int | None = None,
    overdue_only: bool = False,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    d = _require_visible(db, desk_id, current_user)
    arts, now, today = _desk_articles(db, desk_id)
    if holder_id:
        arts = [a for a in arts if a.holder_id == holder_id]
    if overdue_only:
        arts = [a for a in arts if svc.is_overdue(a, d, now)]
    # পুরনো অপেক্ষা আগে (বিলম্ব চোখে পড়ে)
    arts.sort(key=lambda a: a.holder_since or a.created_at)
    cols: dict[str, list[Article]] = {c: [] for c in COLUMNS}
    for a in arts:
        c = _column_of(a, today)
        if c:
            cols[c].append(a)
    shown = {c: v[:COLUMN_LIMIT] for c, v in cols.items()}
    svc.attach_desk_info(db, [a for v in shown.values() for a in v])
    return {
        "columns": {c: [ArticleListOut.model_validate(a).model_dump(mode="json") for a in v] for c, v in shown.items()},
        "totals": {c: len(v) for c, v in cols.items()},
        "limit": COLUMN_LIMIT,
    }


@router.get("/desks/{desk_id}/activity")
def desk_activity(desk_id: int, limit: int = Query(40, ge=1, le=200), current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    _require_visible(db, desk_id, current_user)
    rows = db.execute(
        select(ArticleStatusHistory, Article.headline)
        .join(Article, Article.id == ArticleStatusHistory.article_id)
        .where(Article.desk_id == desk_id)
        .order_by(ArticleStatusHistory.id.desc()).limit(limit)
    ).all()
    uids = {h.changed_by for h, _ in rows if h.changed_by}
    names = {u.id: _name(u) for u in db.scalars(select(User).where(User.id.in_(uids)))} if uids else {}
    return [{
        "id": h.id, "article_id": h.article_id, "headline": hl, "from_status": h.from_status, "to_status": h.to_status,
        "by": names.get(h.changed_by) if h.changed_by else "সিস্টেম", "note": h.note, "at": h.created_at.isoformat(),
    } for h, hl in rows]


# ── সদস্য ──

class MemberIn(BaseModel):
    user_id: int
    role: str = "reporter"


class MemberPatch(BaseModel):
    role: str


def _check_role(role: str):
    if role not in DESK_ROLES:
        raise HTTPException(status_code=400, detail=f"ভূমিকা হতে হবে: {', '.join(DESK_ROLES)}")


@router.post("/desks/{desk_id}/members", status_code=status.HTTP_201_CREATED)
def add_member(desk_id: int, payload: MemberIn, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    _require_manage(db, desk_id, current_user)
    _check_role(payload.role)
    u = db.get(User, payload.user_id)
    if not u or not u.is_active:
        raise HTTPException(status_code=404, detail="ব্যবহারকারী পাওয়া যায়নি")
    if db.scalar(select(EditorialDeskMember.id).where(EditorialDeskMember.desk_id == desk_id, EditorialDeskMember.user_id == payload.user_id)):
        raise HTTPException(status_code=400, detail="ইনি আগে থেকেই এই ডেস্কের সদস্য")
    m = EditorialDeskMember(desk_id=desk_id, user_id=payload.user_id, role=payload.role)
    db.add(m)
    db.flush()
    _sync_head(db, desk_id)
    db.commit()
    return {"id": m.id, "user_id": m.user_id, "role": m.role}


@router.patch("/desks/{desk_id}/members/{member_id}")
def update_member(desk_id: int, member_id: int, payload: MemberPatch, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    _require_manage(db, desk_id, current_user)
    _check_role(payload.role)
    m = db.get(EditorialDeskMember, member_id)
    if not m or m.desk_id != desk_id:
        raise HTTPException(status_code=404, detail="সদস্য পাওয়া যায়নি")
    m.role = payload.role
    db.flush()
    _sync_head(db, desk_id)
    db.commit()
    return {"id": m.id, "user_id": m.user_id, "role": m.role}


@router.delete("/desks/{desk_id}/members/{member_id}", status_code=status.HTTP_204_NO_CONTENT)
def remove_member(desk_id: int, member_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    _require_manage(db, desk_id, current_user)
    m = db.get(EditorialDeskMember, member_id)
    if not m or m.desk_id != desk_id:
        raise HTTPException(status_code=404, detail="সদস্য পাওয়া যায়নি")
    db.delete(m)
    db.flush()
    _sync_head(db, desk_id)
    db.commit()


def _sync_head(db: Session, desk_id: int) -> None:
    """পুরনো desk_head_id ফিল্ড সদস্য-তালিকার সাথে সঙ্গতিপূর্ণ রাখে"""
    d = db.get(EditorialDesk, desk_id)
    d.desk_head_id = svc.desk_head_id(db, desk_id)


# ── ক্যাটাগরি-ম্যাপ ও SLA ──

class CategoriesIn(BaseModel):
    category_ids: list[int]


@router.put("/desks/{desk_id}/categories")
def set_categories(desk_id: int, payload: CategoriesIn, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    _require_manage(db, desk_id, current_user)
    ids = list(dict.fromkeys(payload.category_ids))
    found = set(db.scalars(select(Category.id).where(Category.id.in_(ids)))) if ids else set()
    if found != set(ids):
        raise HTTPException(status_code=404, detail="কিছু ক্যাটাগরি পাওয়া যায়নি")
    # একটি ক্যাটাগরি একটিমাত্র ডেস্কের — অন্য ডেস্ক থেকে সরে আসে; এই ডেস্কের বাদ-পড়াগুলো মুছে যায়
    for row in db.scalars(select(EditorialDeskCategory).where(
            (EditorialDeskCategory.desk_id == desk_id) | (EditorialDeskCategory.category_id.in_(ids or [-1])))):
        db.delete(row)
    db.flush()
    for cid in ids:
        db.add(EditorialDeskCategory(desk_id=desk_id, category_id=cid))
    db.commit()
    return {"category_ids": ids}


class SlaIn(BaseModel):
    review_sla_hours: int | None = None
    approve_sla_hours: int | None = None


@router.put("/desks/{desk_id}/sla")
def set_sla(desk_id: int, payload: SlaIn, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    d = _require_manage(db, desk_id, current_user)
    for k, v in payload.model_dump(exclude_none=True).items():
        if not 1 <= v <= 24 * 14:
            raise HTTPException(status_code=400, detail="সীমা ১ থেকে ৩৩৬ ঘণ্টার মধ্যে হতে হবে")
        setattr(d, k, v)
    db.commit()
    return {"review_sla_hours": d.review_sla_hours, "approve_sla_hours": d.approve_sla_hours}


@router.get("/staff")
def staff_list(q: str | None = None, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """সদস্য/হস্তান্তর বাছাইয়ের জন্য এডিটরিয়াল স্টাফ (শুধু নাম/ইমেইল)।"""
    from app.services.notify import users_with_permission
    ids = users_with_permission(db, "editorial.access")
    if not ids:
        return []
    users = list(db.scalars(select(User).where(User.id.in_(ids)).order_by(User.first_name, User.last_name)))
    needle = (q or "").strip().lower()
    return [
        {"id": u.id, "name": _name(u), "email": u.email, "can_review": u.has_permission("articles.review")}
        for u in users
        if not needle or needle in f"{_name(u)} {u.email or ''}".lower()
    ][:100]
