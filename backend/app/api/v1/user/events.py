"""Module 15 — Events (তৈরি + টিকেট কেনা), Role: user"""
import uuid

from fastapi import APIRouter, Depends, HTTPException, UploadFile, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.crud import apply_update, ensure_unique, get_or_404, soft_delete
from app.api.deps import get_current_user, get_db
from app.models.integrity import Event, EventAttendee, TicketTier
from app.models.user import User
from app.schemas.integrity import (
    BuyTicketIn, EventAttendeeOut, EventCreate, EventOut, EventUpdate, TicketTierCreate, TicketTierOut,
    TicketTierUpdate,
)

from app.utils.uploads import IMAGE_TYPES, MAX_IMAGE_BYTES, save_upload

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
def add_ticket_tier(
    event_id: int,
    payload: TicketTierCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    event = db.scalar(select(Event).where(Event.id == event_id))
    if not event:
        raise HTTPException(status_code=404, detail="ইভেন্ট পাওয়া যায়নি")
    # শুধু আয়োজক (বা events.manage ধারী) টিকেট টিয়ার যোগ করতে পারবে
    if event.organizer_id != current_user.id and not current_user.has_permission("events.manage"):
        raise HTTPException(status_code=403, detail="শুধু ইভেন্টের আয়োজক টিকেট টিয়ার যোগ করতে পারবেন")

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

@router.post("/{event_id}/cover", response_model=EventOut)
def upload_event_cover(
    event_id: int,
    file: UploadFile,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    event = db.scalar(select(Event).where(Event.id == event_id))
    if not event:
        raise HTTPException(status_code=404, detail="ইভেন্ট পাওয়া যায়নি")
    if event.organizer_id != current_user.id and not current_user.has_permission("events.manage"):
        raise HTTPException(status_code=403, detail="শুধু ইভেন্টের আয়োজক কভার ছবি দিতে পারবেন")
    event.cover_image_url = save_upload(file, "covers", IMAGE_TYPES, MAX_IMAGE_BYTES)
    db.commit()
    db.refresh(event)
    return event


# ── Phase 3: নিজের ইভেন্ট ম্যানেজ ──


def _managed_event(db: Session, user: User, event_id: int) -> Event:
    ev = get_or_404(db, Event, event_id, "ইভেন্ট পাওয়া যায়নি")
    if ev.organizer_id != user.id and not user.has_permission("events.manage"):
        raise HTTPException(status_code=403, detail="শুধু আয়োজক এটি করতে পারবেন")
    return ev


@router.get("/my", response_model=list[EventOut])
def list_my_events(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    stmt = select(Event).where(Event.organizer_id == current_user.id).order_by(Event.start_time.desc())
    return list(db.scalars(stmt))


@router.patch("/{event_id}", response_model=EventOut)
def update_event(
    event_id: int,
    payload: EventUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    ev = _managed_event(db, current_user, event_id)
    if payload.slug is not None:
        ensure_unique(db, Event, "slug", payload.slug, ev.id, "এই slug দিয়ে ইভেন্ট আগে থেকেই আছে")
    apply_update(ev, payload)
    if ev.end_time < ev.start_time:
        raise HTTPException(status_code=400, detail="শেষ সময় শুরুর আগে হতে পারে না")
    db.commit()
    db.refresh(ev)
    return ev


@router.post("/{event_id}/cancel", response_model=EventOut)
def cancel_event(event_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    ev = _managed_event(db, current_user, event_id)
    ev.is_active = False
    db.commit()
    db.refresh(ev)
    return ev


def _tier(db: Session, event_id: int, tier_id: int) -> TicketTier:
    t = db.get(TicketTier, tier_id)
    if not t or t.event_id != event_id:
        raise HTTPException(status_code=404, detail="টিকেট টিয়ার পাওয়া যায়নি")
    return t


@router.patch("/{event_id}/tiers/{tier_id}", response_model=TicketTierOut)
def update_ticket_tier(
    event_id: int,
    tier_id: int,
    payload: TicketTierUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    _managed_event(db, current_user, event_id)
    t = _tier(db, event_id, tier_id)
    apply_update(t, payload)
    if t.quantity_available < t.quantity_sold:
        raise HTTPException(status_code=400, detail="মোট সংখ্যা ইতিমধ্যে বিক্রিত টিকেটের চেয়ে কম হতে পারে না")
    db.commit()
    db.refresh(t)
    return t


@router.delete("/{event_id}/tiers/{tier_id}", status_code=204)
def delete_ticket_tier(
    event_id: int,
    tier_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    _managed_event(db, current_user, event_id)
    t = _tier(db, event_id, tier_id)
    if t.quantity_sold > 0:
        raise HTTPException(status_code=409, detail="টিকেট বিক্রি হয়ে গেছে — মোছা যাবে না")
    db.delete(t)
    db.commit()


@router.delete("/{event_id}", status_code=204)
def delete_event(event_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """আয়োজক/ম্যানেজার ইভেন্ট রিসাইকেল বিনে পাঠান (৩০ দিন ফেরানো যায়)।"""
    ev = _managed_event(db, current_user, event_id)
    soft_delete(db, ev, current_user.id)
    db.commit()
