"""
Module 18 — Editorial Workflow — Newsroom CMS
Role: editorial (ডেস্ক, পিচ, অ্যাসাইনমেন্ট ব্যবস্থাপনা)
"""
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_db
from app.models.newsroom import EditorialAssignment, EditorialDesk, StoryPitch
from app.models.user import User
from app.schemas.newsroom import (
    AssignmentCreate, AssignmentOut, DeskCreate, DeskOut,
    PitchCreate, PitchOut, PitchReviewIn,
)

router = APIRouter()


def _utcnow() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


# ── Desks ──


@router.post("/desks", response_model=DeskOut, status_code=status.HTTP_201_CREATED)
def create_desk(payload: DeskCreate, db: Session = Depends(get_db)):
    existing = db.scalar(select(EditorialDesk).where(EditorialDesk.slug == payload.slug))
    if existing:
        raise HTTPException(status_code=400, detail="এই slug দিয়ে ডেস্ক আগে থেকেই আছে")

    desk = EditorialDesk(**payload.model_dump())
    db.add(desk)
    db.commit()
    db.refresh(desk)
    return desk


@router.get("/desks", response_model=list[DeskOut])
def list_desks(db: Session = Depends(get_db)):
    return list(db.scalars(select(EditorialDesk).where(EditorialDesk.is_active == True)))  # noqa: E712


# ── Story Pitches ──


@router.post("/pitches", response_model=PitchOut, status_code=status.HTTP_201_CREATED)
def create_pitch(
    payload: PitchCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    desk = db.scalar(select(EditorialDesk).where(EditorialDesk.id == payload.desk_id))
    if not desk:
        raise HTTPException(status_code=404, detail="ডেস্ক পাওয়া যায়নি")

    pitch = StoryPitch(**payload.model_dump(), pitched_by=current_user.id)
    db.add(pitch)
    db.commit()
    db.refresh(pitch)
    return pitch


@router.get("/pitches", response_model=list[PitchOut])
def list_pitches(status_filter: str | None = None, db: Session = Depends(get_db)):
    stmt = select(StoryPitch)
    if status_filter:
        stmt = stmt.where(StoryPitch.status == status_filter)
    stmt = stmt.order_by(StoryPitch.created_at.desc())
    return list(db.scalars(stmt))


@router.post("/pitches/{pitch_id}/review", response_model=PitchOut)
def review_pitch(
    pitch_id: int,
    payload: PitchReviewIn,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    pitch = db.scalar(select(StoryPitch).where(StoryPitch.id == pitch_id))
    if not pitch:
        raise HTTPException(status_code=404, detail="পিচ পাওয়া যায়নি")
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


@router.post("/assignments", response_model=AssignmentOut, status_code=status.HTTP_201_CREATED)
def create_assignment(
    payload: AssignmentCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    desk = db.scalar(select(EditorialDesk).where(EditorialDesk.id == payload.desk_id))
    if not desk:
        raise HTTPException(status_code=404, detail="ডেস্ক পাওয়া যায়নি")

    assignee = db.scalar(select(User).where(User.id == payload.assigned_to))
    if not assignee:
        raise HTTPException(status_code=404, detail="যাকে অ্যাসাইন করা হচ্ছে সে পাওয়া যায়নি")

    assignment = EditorialAssignment(**payload.model_dump(), assigned_by=current_user.id)
    db.add(assignment)

    # পিচ থেকে অ্যাসাইনমেন্ট তৈরি হলে পিচের status আপডেট হবে
    if payload.pitch_id:
        pitch = db.scalar(select(StoryPitch).where(StoryPitch.id == payload.pitch_id))
        if pitch:
            pitch.status = "assigned"

    db.commit()
    db.refresh(assignment)
    return assignment


@router.get("/assignments/my", response_model=list[AssignmentOut])
def list_my_assignments(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    stmt = select(EditorialAssignment).where(
        EditorialAssignment.assigned_to == current_user.id
    ).order_by(EditorialAssignment.deadline)
    return list(db.scalars(stmt))


@router.post("/assignments/{assignment_id}/complete", response_model=AssignmentOut)
def complete_assignment(assignment_id: int, db: Session = Depends(get_db)):
    assignment = db.scalar(select(EditorialAssignment).where(EditorialAssignment.id == assignment_id))
    if not assignment:
        raise HTTPException(status_code=404, detail="অ্যাসাইনমেন্ট পাওয়া যায়নি")

    assignment.status = "completed"
    assignment.completed_at = _utcnow()
    db.commit()
    db.refresh(assignment)
    return assignment