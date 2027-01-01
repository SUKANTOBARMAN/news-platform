"""Module 16 — Compliance (নিজের কনসেন্ট, সাপোর্ট টিকেট), Role: user"""
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.api.deps import get_current_user, get_db
from app.models.user import User
from app.models.compliance import DataDeletionRequest, GdprDataExport, SupportTicket, TicketReply, UserConsent
from app.schemas.compliance import (
    ConsentIn, ConsentOut, DataExportOut, DeletionRequestCreate, DeletionRequestOut,
    TicketCreate, TicketOut, TicketReplyCreate, TicketReplyOut,
)

from app.models.billing import InAppPurchase
from app.schemas.billing import IapOut, IapVerifyIn

router = APIRouter()


def _utcnow() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


@router.post("/consents", response_model=ConsentOut, status_code=201)
def record_consent(
    payload: ConsentIn,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    consent = UserConsent(
        user_id=current_user.id, **payload.model_dump(), granted_at=_utcnow()
    )
    db.add(consent)
    db.commit()
    db.refresh(consent)
    return consent


@router.get("/consents", response_model=list[ConsentOut])
def list_my_consents(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    stmt = select(UserConsent).where(UserConsent.user_id == current_user.id)
    return list(db.scalars(stmt))


@router.post("/tickets", response_model=TicketOut, status_code=201)
def create_ticket(
    payload: TicketCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    import uuid

    ticket_number = f"SUP-{datetime.now().year}-{uuid.uuid4().hex[:8].upper()}"
    ticket = SupportTicket(
        user_id=current_user.id, ticket_number=ticket_number, **payload.model_dump()
    )
    db.add(ticket)
    db.commit()
    db.refresh(ticket)
    return ticket


@router.get("/tickets", response_model=list[TicketOut])
def list_my_tickets(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    বাগ-ফিক্স: আগে selectinload(SupportTicket.replies) সব রিপ্লাই (internal
    note সহ) লোড করত এবং response_model TicketOut-এর replies ফিল্ডে সব দেখাত --
    ইউজার অ্যাডমিনের ইন্টারনাল নোটও দেখে ফেলত। এখন query করার পরেই প্রতিটা
    টিকেট থেকে is_internal_note=True রিপ্লাই ফিল্টার করে বাদ দেওয়া হচ্ছে।
    """
    stmt = select(SupportTicket).where(SupportTicket.user_id == current_user.id).options(
        selectinload(SupportTicket.replies)
    )
    tickets = list(db.scalars(stmt))
    for ticket in tickets:
        ticket.replies = [r for r in ticket.replies if not r.is_internal_note]
    return tickets


@router.post("/tickets/{ticket_id}/replies", response_model=TicketReplyOut, status_code=201)
def reply_to_ticket(
    ticket_id: int,
    payload: TicketReplyCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    ticket = db.scalar(select(SupportTicket).where(SupportTicket.id == ticket_id))
    if not ticket:
        raise HTTPException(status_code=404, detail="টিকেট পাওয়া যায়নি")
    if ticket.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="শুধু নিজের টিকেটে রিপ্লাই দেওয়া যায়")

    reply = TicketReply(
        ticket_id=ticket_id, user_id=current_user.id,
        message=payload.message, is_internal_note=False,
        created_at=_utcnow(),
    )
    db.add(reply)
    db.commit()
    db.refresh(reply)
    return reply

# ── GDPR: Deletion Request ──


@router.post("/deletion-request", response_model=DeletionRequestOut, status_code=201)
def request_deletion(
    payload: DeletionRequestCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    existing = db.scalar(
        select(DataDeletionRequest).where(
            DataDeletionRequest.user_id == current_user.id,
            DataDeletionRequest.status.in_(["pending", "processing"]),
        )
    )
    if existing:
        raise HTTPException(status_code=400, detail="ইতিমধ্যে একটা ডিলিশন রিকোয়েস্ট প্রসেসিং-এ আছে")

    request = DataDeletionRequest(user_id=current_user.id, reason=payload.reason)
    db.add(request)
    db.commit()
    db.refresh(request)
    return request


@router.get("/deletion-request", response_model=DeletionRequestOut)
def get_my_deletion_request(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    request = db.scalar(
        select(DataDeletionRequest)
        .where(DataDeletionRequest.user_id == current_user.id)
        .order_by(DataDeletionRequest.created_at.desc())
    )
    if not request:
        raise HTTPException(status_code=404, detail="কোনো ডিলিশন রিকোয়েস্ট পাওয়া যায়নি")
    return request


# ── GDPR: Data Export ──


@router.post("/data-export", response_model=DataExportOut, status_code=201)
def request_data_export(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    export = GdprDataExport(user_id=current_user.id, status="pending")
    db.add(export)
    db.commit()
    db.refresh(export)
    return export


@router.get("/data-export", response_model=list[DataExportOut])
def list_my_data_exports(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    stmt = select(GdprDataExport).where(GdprDataExport.user_id == current_user.id).order_by(
        GdprDataExport.created_at.desc()
    )
    return list(db.scalars(stmt))

