"""
Module 18 — Editorial Workflow — Newsroom CMS
Role: editorial (ডেস্ক, পিচ, অ্যাসাইনমেন্ট ব্যবস্থাপনা)
"""
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_db, require_permission
from app.models.newsroom import EditorialAssignment, EditorialDesk, EditorialDeskMember, StoryPitch
from app.models.user import User
from app.schemas.newsroom import (
    AssignmentCreate, AssignmentOut, DeskCreate, DeskOut,
    PitchCreate, PitchOut, PitchReviewIn, DeskUpdate, PitchUpdate, AssignmentUpdate,
    ReassignIn, DraftFromAssignmentIn, AssignmentListItem, PagedAssignments,
)
from app.models.article import Article, ArticleAuthor, ArticleStatusHistory
from app.models.taxonomy import Category
from app.schemas.article import ArticleOut

router = APIRouter()


def _utcnow() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


# ── Desks ──

manage = Depends(require_permission("newsroom.manage"))


@router.post("/desks", response_model=DeskOut, status_code=status.HTTP_201_CREATED)
def create_desk(payload: DeskCreate, _: User = manage, db: Session = Depends(get_db)):
    existing = db.scalar(select(EditorialDesk).where(EditorialDesk.slug == payload.slug))
    if existing:
        raise HTTPException(status_code=400, detail="এই slug দিয়ে ডেস্ক আগে থেকেই আছে")
    desk = EditorialDesk(**payload.model_dump())
    db.add(desk)
    db.flush()
    if desk.desk_head_id:
        db.add(EditorialDeskMember(desk_id=desk.id, user_id=desk.desk_head_id, role="head"))
    db.commit()
    db.refresh(desk)
    return desk


@router.get("/desks", response_model=list[DeskOut])
def list_desks(include_inactive: bool = False, db: Session = Depends(get_db)):
    stmt = select(EditorialDesk).order_by(EditorialDesk.name)
    if not include_inactive:
        stmt = stmt.where(EditorialDesk.is_active == True)  # noqa: E712
    return list(db.scalars(stmt))


@router.patch("/desks/{desk_id}", response_model=DeskOut)
def update_desk(desk_id: int, payload: DeskUpdate, _: User = manage, db: Session = Depends(get_db)):
    desk = db.get(EditorialDesk, desk_id)
    if not desk:
        raise HTTPException(status_code=404, detail="ডেস্ক পাওয়া যায়নি")
    data = payload.model_dump(exclude_unset=True)
    if data.get("parent_desk_id") == desk_id:
        raise HTTPException(status_code=400, detail="ডেস্ক নিজের প্যারেন্ট হতে পারে না")
    for k, v in data.items():
        setattr(desk, k, v)
    if data.get("desk_head_id"):
        m = db.scalar(select(EditorialDeskMember).where(EditorialDeskMember.desk_id == desk_id, EditorialDeskMember.user_id == data["desk_head_id"]))
        if m:
            m.role = "head"
        else:
            db.add(EditorialDeskMember(desk_id=desk_id, user_id=data["desk_head_id"], role="head"))
    db.commit()
    db.refresh(desk)
    return desk


@router.delete("/desks/{desk_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_desk(desk_id: int, _: User = manage, db: Session = Depends(get_db)):
    """সক্রিয় অ্যাসাইনমেন্ট থাকলে মোছা যাবে না; নইলে নিষ্ক্রিয় (সফট-ডিলিট)।"""
    desk = db.get(EditorialDesk, desk_id)
    if not desk:
        raise HTTPException(status_code=404, detail="ডেস্ক পাওয়া যায়নি")
    active = db.scalar(
        select(func.count(EditorialAssignment.id)).where(
            EditorialAssignment.desk_id == desk_id, EditorialAssignment.status == "active"
        )
    )
    if active:
        raise HTTPException(status_code=400, detail=f"এই ডেস্কে {active}টি সক্রিয় অ্যাসাইনমেন্ট আছে")
    desk.is_active = False
    db.commit()


# ── Story Pitches ──


def _pitch_or_404(db: Session, pitch_id: int) -> StoryPitch:
    pitch = db.get(StoryPitch, pitch_id)
    if not pitch:
        raise HTTPException(status_code=404, detail="পিচ পাওয়া যায়নি")
    return pitch


def _can_manage(user: User) -> bool:
    return user.has_permission("newsroom.manage")


@router.post("/pitches", response_model=PitchOut, status_code=status.HTTP_201_CREATED)
def create_pitch(payload: PitchCreate, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    desk = db.scalar(select(EditorialDesk).where(EditorialDesk.id == payload.desk_id))
    if not desk:
        raise HTTPException(status_code=404, detail="ডেস্ক পাওয়া যায়নি")
    pitch = StoryPitch(**payload.model_dump(), pitched_by=current_user.id)
    db.add(pitch)
    db.commit()
    db.refresh(pitch)
    return pitch


@router.get("/pitches", response_model=list[PitchOut])
def list_pitches(
    status_filter: str | None = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """ডেস্ক-ভূমিকা সব পিচ দেখে; সাংবাদিক শুধু নিজেরগুলো।"""
    stmt = select(StoryPitch)
    if not _can_manage(current_user):
        stmt = stmt.where(StoryPitch.pitched_by == current_user.id)
    if status_filter:
        stmt = stmt.where(StoryPitch.status == status_filter)
    return list(db.scalars(stmt.order_by(StoryPitch.created_at.desc())))


@router.get("/pitches/{pitch_id}", response_model=PitchOut)
def get_pitch(pitch_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    pitch = _pitch_or_404(db, pitch_id)
    if pitch.pitched_by != current_user.id and not _can_manage(current_user):
        raise HTTPException(status_code=403, detail="এটি আপনার পিচ নয়")
    return pitch


@router.patch("/pitches/{pitch_id}", response_model=PitchOut)
def update_pitch(pitch_id: int, payload: PitchUpdate, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    pitch = _pitch_or_404(db, pitch_id)
    if pitch.pitched_by != current_user.id and not _can_manage(current_user):
        raise HTTPException(status_code=403, detail="এটি আপনার পিচ নয়")
    if pitch.status != "pending":
        raise HTTPException(status_code=400, detail="রিভিউ হয়ে যাওয়া পিচ বদলানো যায় না")
    for k, v in payload.model_dump(exclude_unset=True).items():
        if v is not None:
            setattr(pitch, k, v)
    db.commit()
    db.refresh(pitch)
    return pitch


@router.post("/pitches/{pitch_id}/withdraw", response_model=PitchOut)
def withdraw_pitch(pitch_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    pitch = _pitch_or_404(db, pitch_id)
    if pitch.pitched_by != current_user.id:
        raise HTTPException(status_code=403, detail="এটি আপনার পিচ নয়")
    if pitch.status != "pending":
        raise HTTPException(status_code=400, detail="শুধু অপেক্ষমাণ পিচ প্রত্যাহার করা যায়")
    pitch.status = "withdrawn"
    db.commit()
    db.refresh(pitch)
    return pitch


@router.delete("/pitches/{pitch_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_pitch(pitch_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    pitch = _pitch_or_404(db, pitch_id)
    if pitch.pitched_by != current_user.id and not _can_manage(current_user):
        raise HTTPException(status_code=403, detail="এটি আপনার পিচ নয়")
    if pitch.status in ("approved", "assigned"):
        raise HTTPException(status_code=400, detail="অনুমোদিত/অ্যাসাইন হওয়া পিচ মোছা যায় না")
    has_asg = db.scalar(select(func.count(EditorialAssignment.id)).where(EditorialAssignment.pitch_id == pitch_id))
    if has_asg:
        raise HTTPException(status_code=400, detail="এই পিচে অ্যাসাইনমেন্ট আছে")
    db.delete(pitch)
    db.commit()


@router.post("/pitches/{pitch_id}/review", response_model=PitchOut)
def review_pitch(pitch_id: int, payload: PitchReviewIn, current_user: User = manage, db: Session = Depends(get_db)):
    pitch = _pitch_or_404(db, pitch_id)
    if pitch.status != "pending":
        raise HTTPException(status_code=400, detail="এই পিচ ইতিমধ্যে রিভিউ করা হয়ে গেছে")
    if payload.status not in ("approved", "rejected"):
        raise HTTPException(status_code=400, detail="status অবশ্যই 'approved' বা 'rejected' হতে হবে")
    pitch.status = payload.status
    pitch.feedback = payload.feedback
    pitch.reviewed_by = current_user.id
    db.commit()
    db.refresh(pitch)
    return pitch


# ── Editorial Assignments ──


def _asg_or_404(db: Session, assignment_id: int) -> EditorialAssignment:
    a = db.get(EditorialAssignment, assignment_id)
    if not a:
        raise HTTPException(status_code=404, detail="অ্যাসাইনমেন্ট পাওয়া যায়নি")
    return a


def _check_asg_access(a: EditorialAssignment, user: User) -> None:
    if a.assigned_to != user.id and not _can_manage(user):
        raise HTTPException(status_code=403, detail="এই অ্যাসাইনমেন্ট আপনার নয়")


def _require_active(a: EditorialAssignment) -> None:
    if a.status != "active":
        raise HTTPException(status_code=400, detail=f"অ্যাসাইনমেন্ট এখন '{a.status}' — বদলানো যাবে না")


@router.post("/assignments", response_model=AssignmentOut, status_code=status.HTTP_201_CREATED)
def create_assignment(payload: AssignmentCreate, current_user: User = manage, db: Session = Depends(get_db)):
    desk = db.scalar(select(EditorialDesk).where(EditorialDesk.id == payload.desk_id))
    if not desk:
        raise HTTPException(status_code=404, detail="ডেস্ক পাওয়া যায়নি")
    assignee = db.scalar(select(User).where(User.id == payload.assigned_to))
    if not assignee:
        raise HTTPException(status_code=404, detail="যাকে অ্যাসাইন করা হচ্ছে সে পাওয়া যায়নি")
    assignment = EditorialAssignment(**payload.model_dump(), assigned_by=current_user.id)
    db.add(assignment)
    if payload.pitch_id:
        pitch = db.scalar(select(StoryPitch).where(StoryPitch.id == payload.pitch_id))
        if pitch:
            pitch.status = "assigned"
    db.commit()
    db.refresh(assignment)
    return assignment


@router.get("/assignments", response_model=PagedAssignments)
def list_assignments(
    status_filter: str | None = None,
    assigned_to: int | None = None,
    desk_id: int | None = None,
    overdue: bool = False,
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    _: User = manage,
    db: Session = Depends(get_db),
):
    """অ্যাসাইনমেন্ট বোর্ড (এডিটরের জন্য) — ফিল্টার + পেজিনেশন।"""
    now = _utcnow()
    stmt = select(EditorialAssignment)
    if status_filter:
        stmt = stmt.where(EditorialAssignment.status == status_filter)
    if assigned_to:
        stmt = stmt.where(EditorialAssignment.assigned_to == assigned_to)
    if desk_id:
        stmt = stmt.where(EditorialAssignment.desk_id == desk_id)
    if overdue:
        stmt = stmt.where(EditorialAssignment.status == "active", EditorialAssignment.deadline < now)
    total = db.scalar(select(func.count()).select_from(stmt.subquery())) or 0
    rows = list(db.scalars(stmt.order_by(EditorialAssignment.deadline).offset(skip).limit(limit)))
    users = {u.id: u for u in db.scalars(select(User).where(User.id.in_({r.assigned_to for r in rows} or {0})))}
    desks = {d.id: d for d in db.scalars(select(EditorialDesk).where(EditorialDesk.id.in_({r.desk_id for r in rows} or {0})))}
    items = []
    for r in rows:
        item = AssignmentListItem.model_validate(r)
        item.is_overdue = r.status == "active" and r.deadline < now
        u = users.get(r.assigned_to)
        item.assignee_name = f"{u.first_name} {u.last_name}".strip() if u else None
        item.desk_name = desks[r.desk_id].name if r.desk_id in desks else None
        items.append(item)
    return {"items": items, "total": total, "skip": skip, "limit": limit}


@router.get("/assignments/my", response_model=list[AssignmentOut])
def list_my_assignments(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    stmt = select(EditorialAssignment).where(EditorialAssignment.assigned_to == current_user.id).order_by(EditorialAssignment.deadline)
    return list(db.scalars(stmt))


@router.get("/assignments/{assignment_id}", response_model=AssignmentOut)
def get_assignment(assignment_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    a = _asg_or_404(db, assignment_id)
    _check_asg_access(a, current_user)
    return a


@router.patch("/assignments/{assignment_id}", response_model=AssignmentOut)
def update_assignment(assignment_id: int, payload: AssignmentUpdate, _: User = manage, db: Session = Depends(get_db)):
    a = _asg_or_404(db, assignment_id)
    _require_active(a)
    data = payload.model_dump(exclude_unset=True)
    if "priority" in data and data["priority"] not in ("low", "normal", "high", "urgent"):
        raise HTTPException(status_code=400, detail="priority: low/normal/high/urgent")
    for k, v in data.items():
        if v is not None:
            setattr(a, k, v)
    db.commit()
    db.refresh(a)
    return a


@router.post("/assignments/{assignment_id}/reassign", response_model=AssignmentOut)
def reassign_assignment(assignment_id: int, payload: ReassignIn, _: User = manage, db: Session = Depends(get_db)):
    a = _asg_or_404(db, assignment_id)
    _require_active(a)
    if not db.get(User, payload.assigned_to):
        raise HTTPException(status_code=404, detail="ব্যবহারকারী পাওয়া যায়নি")
    a.assigned_to = payload.assigned_to
    if payload.note:
        a.story_brief = f"{a.story_brief}\n\n[পুনর্বণ্টন নোট] {payload.note}"
    db.commit()
    db.refresh(a)
    return a


@router.post("/assignments/{assignment_id}/cancel", response_model=AssignmentOut)
def cancel_assignment(assignment_id: int, _: User = manage, db: Session = Depends(get_db)):
    a = _asg_or_404(db, assignment_id)
    _require_active(a)
    a.status = "cancelled"
    db.commit()
    db.refresh(a)
    return a


@router.post("/assignments/{assignment_id}/complete", response_model=AssignmentOut)
def complete_assignment(assignment_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    a = _asg_or_404(db, assignment_id)
    _check_asg_access(a, current_user)
    _require_active(a)
    a.status = "completed"
    a.completed_at = _utcnow()
    db.commit()
    db.refresh(a)
    return a


@router.post("/assignments/{assignment_id}/create-draft", response_model=ArticleOut, status_code=status.HTTP_201_CREATED)
def create_draft_from_assignment(
    assignment_id: int, payload: DraftFromAssignmentIn,
    current_user: User = Depends(get_current_user), db: Session = Depends(get_db),
):
    """অ্যাসাইনমেন্ট থেকে সরাসরি খসড়া আর্টিকেল — ব্রিফ হয় excerpt, লিংক বসে যায়।"""
    a = _asg_or_404(db, assignment_id)
    _check_asg_access(a, current_user)
    _require_active(a)
    if a.article_id:
        raise HTTPException(status_code=400, detail="এই অ্যাসাইনমেন্টে আগে থেকেই খসড়া আছে")
    if not db.get(Category, payload.primary_category_id):
        raise HTTPException(status_code=404, detail="ক্যাটাগরি পাওয়া যায়নি")
    slug = payload.slug or f"asg-{a.id}-{int(_utcnow().timestamp())}"
    if db.scalar(select(Article.id).where(Article.slug == slug)):
        raise HTTPException(status_code=400, detail="এই slug আগে থেকেই আছে")
    art = Article(
        headline=payload.headline or a.story_brief[:120], slug=slug, excerpt=a.story_brief,
        primary_category_id=payload.primary_category_id, created_by=a.assigned_to, desk_id=a.desk_id,
    )
    db.add(art)
    db.flush()
    from app.services import desks as desk_svc
    desk_svc.apply_holder(db, art, "draft")
    db.add(ArticleAuthor(article_id=art.id, user_id=a.assigned_to, is_primary=True))
    db.add(ArticleStatusHistory(article_id=art.id, from_status=None, to_status="draft", changed_by=current_user.id, note=f"অ্যাসাইনমেন্ট #{a.id} থেকে"))
    a.article_id = art.id
    db.commit()
    db.refresh(art)
    return art
