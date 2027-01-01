"""
Cross-cutting service — যেকোনো route থেকে matching webhook-গুলোতে ইভেন্ট
ডিসপ্যাচ করতে।

ব্যবহার (ভবিষ্যতে অন্য মডিউল থেকে):
    from app.services.webhook_service import dispatch_webhook_event
    dispatch_webhook_event(db, "article.published", {"article_id": article.id, "headline": article.headline})

সততার নোট: এটা বাস্তবে HTTP POST করে না (এই স্ক্যাফোল্ডে কোনো external
HTTP client নেই production requirements.txt-এ, আর সিমুলেশন নিরাপদ রাখতে
সত্যিকারের নেটওয়ার্ক কল এড়ানো হয়েছে) -- শুধু WebhookLog রেকর্ড তৈরি করে
"is_success=True, response_status=200" simulate করে। প্রোডাকশনে এটা httpx
দিয়ে আসল POST রিকোয়েস্ট পাঠাবে এবং real response status/error capture করবে,
এবং সাধারণত একটা background queue job (Celery) হিসেবে চলবে যাতে ধীর/ব্যর্থ
webhook মূল রিকোয়েস্ট আটকে না রাখে।
"""
from datetime import datetime, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.compliance import Webhook, WebhookLog


def dispatch_webhook_event(db: Session, event_type: str, payload: dict) -> list[WebhookLog]:
    stmt = select(Webhook).where(Webhook.event_type == event_type, Webhook.is_active == True)  # noqa: E712
    matching_webhooks = list(db.scalars(stmt))

    logs = []
    for webhook in matching_webhooks:
        log = WebhookLog(
            webhook_id=webhook.id,
            event_type=event_type,
            payload=payload,
            response_status=200,  # সিমুলেটেড -- আসল HTTP কল নেই
            is_success=True,
            created_at=datetime.now(timezone.utc).replace(tzinfo=None),
        )
        db.add(log)
        logs.append(log)

    return logs