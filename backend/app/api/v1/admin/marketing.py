"""Module 12 — Marketing, Notifications & Interactive (অ্যাডমিন অংশ), Role: admin"""
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_db
from app.models.article import Article
from app.models.marketing import Notification, Poll, PollOption
from app.models.user import User
from app.schemas.marketing import NotificationCreate, NotificationOut, PollCreate, PollOut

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