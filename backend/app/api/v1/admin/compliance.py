"""Module 16 — Compliance (অ্যাডমিন সাপোর্ট + GDPR প্রসেসিং + অ্যাক্টিভিটি লগ), Role: admin"""
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.api.deps import get_current_user, get_db
from app.models.compliance import ActivityLog, DataDeletionRequest, GdprDataExport, SupportTicket, TicketReply
from app.models.user import User
from app.schemas.compliance import (
    ActivityLogOut,
    DataExportOut,
    DeletionRequestOut,
    TicketOut,
    TicketReplyCreate,
    TicketReplyOut,
)

import secrets

from app.models.compliance import Webhook, WebhookLog
from app.schemas.compliance import WebhookCreate, WebhookLogOut, WebhookOut, WebhookUpdate
from app.services.webhook_service import dispatch_webhook_event
from app.models.compliance import SecureTip
from app.schemas.compliance import TipAdminOut, TipStatusUpdateIn

router = APIRouter()


def _utcnow() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


# ── Support Tickets ──


@router.get("/tickets", response_model=list[TicketOut])
def list_all_tickets(status_filter: str | None = None, db: Session = Depends(get_db)):
    stmt = select(SupportTicket).options(selectinload(SupportTicket.replies))
    if status_filter:
        stmt = stmt.where(SupportTicket.status == status_filter)
    return list(db.scalars(stmt))


@router.post("/tickets/{ticket_id}/reply", response_model=TicketReplyOut, status_code=201)
def admin_reply(
    ticket_id: int,
    payload: TicketReplyCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    ticket = db.scalar(select(SupportTicket).where(SupportTicket.id == ticket_id))
    if not ticket:
        raise HTTPException(status_code=404, detail="টিকেট পাওয়া যায়নি")

    reply = TicketReply(
        ticket_id=ticket_id, user_id=current_user.id, **payload.model_dump(), created_at=_utcnow()
    )
    db.add(reply)
    if ticket.status == "open":
        ticket.status = "in_progress"
    db.commit()
    db.refresh(reply)
    return reply


@router.post("/tickets/{ticket_id}/resolve", response_model=TicketOut)
def resolve_ticket(ticket_id: int, db: Session = Depends(get_db)):
    ticket = db.scalar(select(SupportTicket).where(SupportTicket.id == ticket_id))
    if not ticket:
        raise HTTPException(status_code=404, detail="টিকেট পাওয়া যায়নি")
    ticket.status = "resolved"
    db.commit()
    db.refresh(ticket)
    return ticket


# ── GDPR: Deletion Requests ──


@router.get("/deletion-requests", response_model=list[DeletionRequestOut])
def list_deletion_requests(status_filter: str | None = None, db: Session = Depends(get_db)):
    stmt = select(DataDeletionRequest)
    if status_filter:
        stmt = stmt.where(DataDeletionRequest.status == status_filter)
    stmt = stmt.order_by(DataDeletionRequest.created_at.desc())
    return list(db.scalars(stmt))


@router.post("/deletion-requests/{request_id}/process", response_model=DeletionRequestOut)
def process_deletion_request(request_id: int, db: Session = Depends(get_db)):
    """
    সততার নোট: এটা আসল ডেটা anonymize/delete করে না (production-এ user PII
    null করা, foreign key-যুক্ত রেকর্ড অ্যানোনিমাইজ করা ইত্যাদি জটিল কাজ
    লাগবে) -- শুধু status="completed" করে আর deletion_log-এ কী "প্রসেস করা
    হয়েছে" তার একটা placeholder রেকর্ড রাখে।
    """
    request = db.scalar(select(DataDeletionRequest).where(DataDeletionRequest.id == request_id))
    if not request:
        raise HTTPException(status_code=404, detail="রিকোয়েস্ট পাওয়া যায়নি")

    request.status = "completed"
    request.completed_at = _utcnow()
    request.deletion_log = {
        "processed_at": request.completed_at.isoformat(),
        "note": "সিমুলেটেড -- প্রোডাকশনে এখানে আসল PII অ্যানোনিমাইজেশন লজিক থাকবে",
    }
    db.commit()
    db.refresh(request)
    return request


# ── GDPR: Data Exports ──


@router.get("/data-exports", response_model=list[DataExportOut])
def list_all_data_exports(db: Session = Depends(get_db)):
    stmt = select(GdprDataExport).order_by(GdprDataExport.created_at.desc())
    return list(db.scalars(stmt))


@router.post("/data-exports/{export_id}/generate", response_model=DataExportOut)
def generate_data_export(export_id: int, db: Session = Depends(get_db)):
    """
    সততার নোট: এটাও সিমুলেটেড -- আসল প্রোডাকশনে ইউজারের সব টেবিল থেকে ডেটা
    কালেক্ট করে একটা JSON/CSV ফাইল বানিয়ে uploads/-এ সেভ করার কথা। এখানে
    শুধু একটা placeholder file_path বসানো হচ্ছে যাতে ওয়ার্কফ্লো দেখানো যায়।
    """
    export = db.scalar(select(GdprDataExport).where(GdprDataExport.id == export_id))
    if not export:
        raise HTTPException(status_code=404, detail="এক্সপোর্ট পাওয়া যায়নি")

    export.status = "ready"
    export.file_path = f"uploads/gdpr_export_user_{export.user_id}.json"
    export.expires_at = _utcnow() + timedelta(days=7)
    db.commit()
    db.refresh(export)
    return export


# ── Activity Log ──


@router.get("/activity-logs", response_model=list[ActivityLogOut])
def list_activity_logs(
    entity_type: str | None = None,
    action: str | None = None,
    limit: int = 50,
    db: Session = Depends(get_db),
):
    stmt = select(ActivityLog)
    if entity_type:
        stmt = stmt.where(ActivityLog.entity_type == entity_type)
    if action:
        stmt = stmt.where(ActivityLog.action == action)
    stmt = stmt.order_by(ActivityLog.created_at.desc()).limit(limit)
    return list(db.scalars(stmt))


# ── Webhooks ──


@router.post("/webhooks", response_model=WebhookOut, status_code=201)
def create_webhook(payload: WebhookCreate, db: Session = Depends(get_db)):
    webhook = Webhook(**payload.model_dump(), secret_key=secrets.token_hex(32))
    db.add(webhook)
    db.commit()
    db.refresh(webhook)
    return webhook


@router.get("/webhooks", response_model=list[WebhookOut])
def list_webhooks(db: Session = Depends(get_db)):
    return list(db.scalars(select(Webhook)))


@router.patch("/webhooks/{webhook_id}/toggle", response_model=WebhookOut)
def toggle_webhook(webhook_id: int, db: Session = Depends(get_db)):
    webhook = db.scalar(select(Webhook).where(Webhook.id == webhook_id))
    if not webhook:
        raise HTTPException(status_code=404, detail="ওয়েবহুক পাওয়া যায়নি")
    webhook.is_active = not webhook.is_active
    db.commit()
    db.refresh(webhook)
    return webhook


@router.delete("/webhooks/{webhook_id}", status_code=204)
def delete_webhook(webhook_id: int, db: Session = Depends(get_db)):
    webhook = db.scalar(select(Webhook).where(Webhook.id == webhook_id))
    if not webhook:
        raise HTTPException(status_code=404, detail="ওয়েবহুক পাওয়া যায়নি")
    db.delete(webhook)
    db.commit()


@router.post("/webhooks/{webhook_id}/test", response_model=WebhookLogOut)
def test_webhook(webhook_id: int, db: Session = Depends(get_db)):
    """
    একটা টেস্ট পেলোড দিয়ে ডেলিভারি সিমুলেট করে -- অ্যাডমিন প্যানেল থেকে
    "এটা কাজ করছে কিনা" যাচাই করার জন্য।
    """
    webhook = db.scalar(select(Webhook).where(Webhook.id == webhook_id))
    if not webhook:
        raise HTTPException(status_code=404, detail="ওয়েবহুক পাওয়া যায়নি")

    test_payload = {"test": True, "message": "এটা একটা টেস্ট ইভেন্ট"}
    logs = dispatch_webhook_event(db, webhook.event_type, test_payload)
    db.commit()

    # dispatch_webhook_event সব matching webhook-এ পাঠায়, কিন্তু আমরা শুধু
    # এই নির্দিষ্ট webhook-এর জন্য তৈরি হওয়া লগটা রিটার্ন করছি
    this_webhook_log = next((log for log in logs if log.webhook_id == webhook_id), None)
    if not this_webhook_log:
        raise HTTPException(
            status_code=400,
            detail="এই ওয়েবহুক নিষ্ক্রিয়, তাই টেস্ট ইভেন্ট পাঠানো যায়নি",
        )
    db.refresh(this_webhook_log)
    return this_webhook_log


@router.get("/webhooks/{webhook_id}/logs", response_model=list[WebhookLogOut])
def list_webhook_logs(webhook_id: int, db: Session = Depends(get_db)):
    stmt = select(WebhookLog).where(WebhookLog.webhook_id == webhook_id).order_by(
        WebhookLog.created_at.desc()
    )
    return list(db.scalars(stmt))


# ── Secure Tips ──


@router.get("/tips", response_model=list[TipAdminOut])
def list_tips(status_filter: str | None = None, db: Session = Depends(get_db)):
    stmt = select(SecureTip)
    if status_filter:
        stmt = stmt.where(SecureTip.status == status_filter)
    stmt = stmt.order_by(SecureTip.created_at.desc())
    return list(db.scalars(stmt))


@router.patch("/tips/{tip_id}", response_model=TipAdminOut)
def update_tip_status(tip_id: int, payload: TipStatusUpdateIn, db: Session = Depends(get_db)):
    tip = db.scalar(select(SecureTip).where(SecureTip.id == tip_id))
    if not tip:
        raise HTTPException(status_code=404, detail="টিপ পাওয়া যায়নি")

    tip.status = payload.status
    if payload.assigned_to is not None:
        tip.assigned_to = payload.assigned_to
    db.commit()
    db.refresh(tip)
    return tip


@router.get("/webhooks/{webhook_id}", response_model=WebhookOut)
def get_webhook(webhook_id: int, db: Session = Depends(get_db)):
    from app.api.crud import get_or_404
    return get_or_404(db, Webhook, webhook_id, "ওয়েবহুক পাওয়া যায়নি")


@router.patch("/webhooks/{webhook_id}", response_model=WebhookOut)
def update_webhook(webhook_id: int, payload: WebhookUpdate, db: Session = Depends(get_db)):
    from app.api.crud import apply_update, get_or_404
    hook = get_or_404(db, Webhook, webhook_id, "ওয়েবহুক পাওয়া যায়নি")
    apply_update(hook, payload)
    db.commit()
    db.refresh(hook)
    return hook


@router.post("/webhooks/{webhook_id}/rotate-secret", response_model=WebhookOut)
def rotate_webhook_secret(webhook_id: int, db: Session = Depends(get_db)):
    from app.api.crud import get_or_404
    hook = get_or_404(db, Webhook, webhook_id, "ওয়েবহুক পাওয়া যায়নি")
    hook.secret_key = secrets.token_hex(32)
    db.commit()
    db.refresh(hook)
    return hook
