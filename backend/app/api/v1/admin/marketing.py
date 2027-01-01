"""Module 12 — Marketing, Notifications & Interactive (অ্যাডমিন অংশ), Role: admin"""
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.crud import apply_update, get_or_404, soft_delete
from app.api.deps import get_db
from app.models.article import Article
from app.models.marketing import Notification, Poll, PollOption, PollVote
from app.models.user import User
from app.schemas.marketing import (
    NotificationCreate, NotificationOut, PollCreate, PollOut, PollUpdate,
)

router = APIRouter()


def _utcnow() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


@router.post("/notifications", response_model=NotificationOut, status_code=status.HTTP_201_CREATED)
def send_notification(payload: NotificationCreate, db: Session = Depends(get_db)):
    """
    একজন নির্দিষ্ট ইউজারকে সরাসরি নোটিফিকেশন পাঠায় -- ব্রডকাস্ট ক্যাম্পেইন
    (push_notifications টেবিল) এখনো ইমপ্লিমেন্ট হয়নি।
    """
    user = db.scalar(select(User).where(User.id == payload.user_id))
    if not user:
        raise HTTPException(status_code=404, detail="ইউজার পাওয়া যায়নি")

    notification = Notification(**payload.model_dump(), created_at=_utcnow())
    db.add(notification)
    db.commit()
    db.refresh(notification)
    return notification


@router.post("/polls", response_model=PollOut, status_code=status.HTTP_201_CREATED)
def create_poll(payload: PollCreate, db: Session = Depends(get_db)):
    if payload.article_id:
        article = db.scalar(select(Article).where(Article.id == payload.article_id))
        if not article:
            raise HTTPException(status_code=404, detail="আর্টিকেল পাওয়া যায়নি")

    poll = Poll(question=payload.question, article_id=payload.article_id)
    db.add(poll)
    db.flush()

    for opt in payload.options:
        db.add(PollOption(poll_id=poll.id, option_text=opt.option_text, sort_order=opt.sort_order))

    db.commit()
    db.refresh(poll)
    return poll


# ── Phase 3: Polls & Notifications — Read / Update / Delete ──


@router.get("/polls", response_model=list[PollOut])
def list_polls(skip: int = 0, limit: int = 50, db: Session = Depends(get_db)):
    stmt = select(Poll).order_by(Poll.id.desc()).offset(max(skip, 0)).limit(min(max(limit, 1), 200))
    return list(db.scalars(stmt))


@router.get("/polls/{poll_id}", response_model=PollOut)
def get_poll(poll_id: int, db: Session = Depends(get_db)):
    return get_or_404(db, Poll, poll_id, "পোল পাওয়া যায়নি")


@router.patch("/polls/{poll_id}", response_model=PollOut)
def update_poll(poll_id: int, payload: PollUpdate, db: Session = Depends(get_db)):
    poll = get_or_404(db, Poll, poll_id, "পোল পাওয়া যায়নি")
    if payload.article_id is not None:
        get_or_404(db, Article, payload.article_id, "আর্টিকেল পাওয়া যায়নি")
    if payload.options is not None:
        if poll.total_votes > 0:
            raise HTTPException(status_code=409, detail="ভোট পড়ার পর অপশন বদলানো যায় না")
        if len(payload.options) < 2:
            raise HTTPException(status_code=400, detail="অন্তত দুটি অপশন লাগবে")
        for o in list(poll.options):
            db.delete(o)
        db.flush()
        for opt in payload.options:
            db.add(PollOption(poll_id=poll.id, option_text=opt.option_text, sort_order=opt.sort_order))
    apply_update(poll, payload, skip={"options"})
    db.commit()
    db.expire(poll)
    return db.get(Poll, poll_id)


@router.post("/polls/{poll_id}/close", response_model=PollOut)
def close_poll(poll_id: int, db: Session = Depends(get_db)):
    poll = get_or_404(db, Poll, poll_id, "পোল পাওয়া যায়নি")
    poll.is_active = False
    db.commit()
    db.refresh(poll)
    return poll


@router.post("/polls/{poll_id}/reopen", response_model=PollOut)
def reopen_poll(poll_id: int, db: Session = Depends(get_db)):
    poll = get_or_404(db, Poll, poll_id, "পোল পাওয়া যায়নি")
    poll.is_active = True
    db.commit()
    db.refresh(poll)
    return poll


@router.delete("/polls/{poll_id}", status_code=204)
def delete_poll(poll_id: int, db: Session = Depends(get_db)):
    poll = get_or_404(db, Poll, poll_id, "পোল পাওয়া যায়নি")
    soft_delete(db, poll, db.info.get("actor_id"))
    db.commit()


@router.get("/notifications", response_model=list[NotificationOut])
def list_notifications(user_id: int | None = None, skip: int = 0, limit: int = 50, db: Session = Depends(get_db)):
    stmt = select(Notification).order_by(Notification.id.desc())
    if user_id is not None:
        stmt = stmt.where(Notification.user_id == user_id)
    return list(db.scalars(stmt.offset(max(skip, 0)).limit(min(max(limit, 1), 200))))


@router.delete("/notifications/{notification_id}", status_code=204)
def delete_notification(notification_id: int, db: Session = Depends(get_db)):
    n = get_or_404(db, Notification, notification_id, "নোটিফিকেশন পাওয়া যায়নি")
    db.delete(n)
    db.commit()
