"""Module 15 — Events (তৈরি + টিকেট কেনা), Role: user"""
import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_db
from app.models.integrity import Event, EventAttendee, TicketTier
from app.models.user import User
from app.schemas.integrity import (
    BuyTicketIn, EventAttendeeOut, EventCreate, EventOut, TicketTierCreate, TicketTierOut,
)

router = APIRouter()


@router.post("/", response_model=EventOut, status_code=status.HTTP_201_CREATED)
def create_event(
    payload: EventCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    existing = db.scalar(select(Event).where(Event.slug == payload.slug))
    if existing:
        raise HTTPException(status_code=400, detail="এই slug দিয়ে ইভেন্ট আগে থেকেই আছে")

    event = Event(**payload.model_dump(), organizer_id=current_user.id)
    db.add(event)
    db.commit()
    db.refresh(event)
    return event


@router.post("/{event_id}/tiers", response_model=TicketTierOut, status_code=201)
def add_ticket_tier(event_id: int, payload: TicketTierCreate, db: Session = Depends(get_db)):
    event = db.scalar(select(Event).where(Event.id == event_id))
    if not event:
        raise HTTPException(status_code=404, detail="ইভেন্ট পাওয়া যায়নি")

    tier = TicketTier(event_id=event_id, **payload.model_dump())
    db.add(tier)
    db.commit()
    db.refresh(tier)
    return tier


@router.post("/{event_id}/buy-ticket", response_model=EventAttendeeOut, status_code=201)
def buy_ticket(
    event_id: int,
    payload: BuyTicketIn,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    দেখো Query নোট, ৯.৪ (Ovesell Prevention) -- quantity_sold বাড়ানোর আগে
    quantity_available-এর মধ্যে আছে কিনা চেক করা হয়। বাস্তব high-concurrency
    প্রোডাকশনে SELECT...FOR UPDATE লাগবে, এই সরলীকৃত ভার্সনে নেই।
    """
    tier = db.scalar(
        select(TicketTier).where(TicketTier.id == payload.ticket_tier_id, TicketTier.event_id == event_id)
    )
    if not tier:
        raise HTTPException(status_code=404, detail="টিকেট টায়ার পাওয়া যায়নি")

    if tier.quantity_sold >= tier.quantity_available:
        raise HTTPException(status_code=400, detail="এই টায়ারের টিকেট শেষ হয়ে গেছে")

    ticket_number = f"TIX-{uuid.uuid4().hex[:10].upper()}"
    attendee = EventAttendee(
        event_id=event_id,
        ticket_tier_id=tier.id,
        user_id=current_user.id,
        attendee_name=payload.attendee_name,
        attendee_email=payload.attendee_email,
        ticket_number=ticket_number,
    )
    db.add(attendee)
    tier.quantity_sold += 1
    db.commit()
    db.refresh(attendee)
    return attendee