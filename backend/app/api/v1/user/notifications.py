"""
Module 12 — Marketing, Notifications & Interactive (ইউজার অংশ)
Role: user (নিজের নোটিফিকেশন দেখা, পোল ভোট দেওয়া)
"""
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_db
from app.models.marketing import Notification, Poll, PollOption, PollVote
from app.models.user import User
from app.schemas.marketing import NotificationOut, PollOut, PollVoteIn

router = APIRouter()


def _utcnow() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


@router.get("/", response_model=list[NotificationOut])
def list_my_notifications(
    unread_only: bool = False,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    stmt = select(Notification).where(Notification.user_id == current_user.id)
    if unread_only:
        stmt = stmt.where(Notification.read_at.is_(None))
    stmt = stmt.order_by(Notification.created_at.desc())
    return list(db.scalars(stmt))


@router.post("/read-all")
def mark_all_as_read(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """নিজের সব অপঠিত নোটিফিকেশন একসাথে পড়া চিহ্নিত করে।"""
    unread = list(
        db.scalars(
            select(Notification).where(
                Notification.user_id == current_user.id, Notification.read_at.is_(None)
            )
        )
    )
    now = _utcnow()
    for n in unread:
        n.read_at = now
    db.commit()
    return {"updated": len(unread)}


@router.post("/{notification_id}/read", response_model=NotificationOut)
def mark_as_read(
    notification_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    notification = db.scalar(
        select(Notification).where(
            Notification.id == notification_id, Notification.user_id == current_user.id
        )
    )
    if not notification:
        raise HTTPException(status_code=404, detail="নোটিফিকেশন পাওয়া যায়নি")

    if not notification.read_at:
        notification.read_at = _utcnow()
        db.commit()
        db.refresh(notification)
    return notification


@router.post("/polls/{poll_id}/vote", response_model=PollOut)
def vote_poll(
    poll_id: int,
    payload: PollVoteIn,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    composite unique (poll_id, user_id)-এর সমতুল্য চেক অ্যাপ্লিকেশন লেয়ারে --
    একই ইউজার একই পোলে দুইবার ভোট দিতে পারবে না।
    """
    poll = db.scalar(select(Poll).where(Poll.id == poll_id, Poll.is_active == True))  # noqa: E712
    if not poll:
        raise HTTPException(status_code=404, detail="পোল পাওয়া যায়নি বা বন্ধ হয়ে গেছে")

    already_voted = db.scalar(
        select(PollVote).where(PollVote.poll_id == poll_id, PollVote.user_id == current_user.id)
    )
    if already_voted:
        raise HTTPException(status_code=400, detail="আপনি ইতিমধ্যে এই পোলে ভোট দিয়েছেন")

    option = db.scalar(
        select(PollOption).where(
            PollOption.id == payload.poll_option_id, PollOption.poll_id == poll_id
        )
    )
    if not option:
        raise HTTPException(status_code=404, detail="অপশন পাওয়া যায়নি")

    db.add(
        PollVote(
            poll_id=poll_id,
            poll_option_id=option.id,
            user_id=current_user.id,
            created_at=_utcnow(),
        )
    )
    option.vote_count += 1
    poll.total_votes += 1
    db.commit()
    db.refresh(poll)
    return poll