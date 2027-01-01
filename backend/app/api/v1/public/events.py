"""Module 15 — Events (পাবলিক ব্রাউজ), Role: public"""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.api.deps import get_db
from app.models.integrity import Event
from app.schemas.integrity import EventOut

router = APIRouter()


@router.get("/", response_model=list[EventOut])
def list_events(db: Session = Depends(get_db)):
    stmt = select(Event).where(Event.is_active == True).options(selectinload(Event.ticket_tiers))  # noqa: E712
    return list(db.scalars(stmt))


@router.get("/{slug}", response_model=EventOut)
def get_event(slug: str, db: Session = Depends(get_db)):
    stmt = select(Event).where(Event.slug == slug).options(selectinload(Event.ticket_tiers))
    event = db.scalar(stmt)
    if not event:
        raise HTTPException(status_code=404, detail="ইভেন্ট পাওয়া যায়নি")
    return event