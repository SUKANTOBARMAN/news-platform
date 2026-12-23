"""
Module 12 — Marketing, Notifications & Interactive (পাবলিক রিড)
Role: public (পোল দেখা, ভোট দেওয়ার আগে -- ভোট দেওয়া user/notifications.py-তে আছে)

নোট: এই ফাইলটা README-এর মূল ম্যাপিং টেবিলে ছিল না -- পোল তৈরি ও ভোট দেওয়ার
endpoint ছিল কিন্তু "পোলটা দেখাও" করার কোনো পাবলিক GET endpoint ছিল না, যা
ফ্রন্টএন্ডে পোল উইজেট দেখানোর জন্য প্রয়োজনীয়।
"""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.api.deps import get_db
from app.models.marketing import Poll
from app.schemas.marketing import PollOut

router = APIRouter()


@router.get("/polls/{poll_id}", response_model=PollOut)
def get_poll(poll_id: int, db: Session = Depends(get_db)):
    stmt = select(Poll).where(Poll.id == poll_id).options(selectinload(Poll.options))
    poll = db.scalar(stmt)
    if not poll:
        raise HTTPException(status_code=404, detail="পোল পাওয়া যায়নি")
    return poll


@router.get("/articles/{article_id}/poll", response_model=PollOut)
def get_article_poll(article_id: int, db: Session = Depends(get_db)):
    """একটা আর্টিকেলে এমবেড করা পোল খুঁজে বের করে (article_id দিয়ে)।"""
    stmt = (
        select(Poll)
        .where(Poll.article_id == article_id, Poll.is_active == True)  # noqa: E712
        .options(selectinload(Poll.options))
    )
    poll = db.scalar(stmt)
    if not poll:
        raise HTTPException(status_code=404, detail="এই আর্টিকেলে কোনো পোল নেই")
    return poll