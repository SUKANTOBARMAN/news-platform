"""
Module 8 — Monetization, Paywall & B2B (ইউজার অংশ)
Role: user (নিজের সাবস্ক্রিপশন দেখা, কেনা, বাতিল করা, ইনস্টিটিউশনাল অ্যাক্সেস চেক)
"""
import uuid
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_db
from app.models.billing import (
    InstitutionalDomain,
    Plan,
    Subscription,
    SubscriptionEvent,
    Transaction,
    UserEntitlement,
)
from app.models.revenue import RevenueAttribution
from app.models.user import User
from app.schemas.billing import (
    InstitutionalAccessCheckIn,
    InstitutionalAccessCheckOut,
    SubscribeIn,
    SubscriptionOut,
    TransactionOut,
)

from app.models.billing import InAppPurchase
from app.schemas.billing import IapOut, IapVerifyIn

router = APIRouter()


def _utcnow() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


DAYS_PER_CYCLE = {"monthly": 30, "quarterly": 90, "annual": 365, "lifetime": 36500}


def _log_event(db: Session, subscription_id: int, user_id: int, event_type: str, event_data: dict | None = None):
    """দেখো Query নোট, event-sourcing প্যাটার্ন -- প্রতিটা লাইফসাইকেল ঘটনা append-only লগ হয়।"""
    db.add(
        SubscriptionEvent(
            subscription_id=subscription_id,
            user_id=user_id,
            event_type=event_type,
            event_data=event_data or {},
            occurred_at=_utcnow(),
        )
    )


@router.post("/subscribe", response_model=SubscriptionOut, status_code=201)
def subscribe(
    payload: SubscribeIn,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    plan = db.scalar(select(Plan).where(Plan.id == payload.plan_id, Plan.is_active == True))  # noqa: E712
    if not plan:
        raise HTTPException(status_code=404, detail="প্ল্যান পাওয়া যায়নি")

    existing_active = db.scalar(
        select(Subscription).where(
            Subscription.user_id == current_user.id, Subscription.status == "active"
        )
    )
    if existing_active:
        raise HTTPException(status_code=400, detail="ইতিমধ্যে একটা সক্রিয় সাবস্ক্রিপশন আছে")

    now = _utcnow()
    days = DAYS_PER_CYCLE.get(plan.billing_cycle, 30)
    subscription = Subscription(
        user_id=current_user.id,
        plan_id=plan.id,
        status="active",
        starts_at=now,
        ends_at=now + timedelta(days=days),
    )
    db.add(subscription)
    db.flush()

    db.add(
        Transaction(
            subscription_id=subscription.id,
            user_id=current_user.id,
            amount=plan.price,
            currency=plan.currency,
            transaction_ref=f"dev_{uuid.uuid4().hex[:16]}",
            payment_gateway="dev_mock",
            status="completed",
        )
    )

    for feature_code in plan.features:
        db.add(
            UserEntitlement(
                user_id=current_user.id,
                feature_code=feature_code,
                granted_by_subscription_id=subscription.id,
                expires_at=subscription.ends_at,
            )
        )

    db.add(
        RevenueAttribution(
            subscription_id=subscription.id,
            user_id=current_user.id,
            attribution_source="article_paywall" if payload.source_article_id else "direct",
            source_article_id=payload.source_article_id,
            attributed_revenue=plan.price,
            created_at=now,
        )
    )

    _log_event(db, subscription.id, current_user.id, "created", {"plan_slug": plan.slug})

    db.commit()
    db.refresh(subscription)
    return subscription


@router.get("/subscription", response_model=SubscriptionOut)
def get_my_subscription(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    subscription = db.scalar(
        select(Subscription).where(
            Subscription.user_id == current_user.id, Subscription.status == "active"
        )
    )
    if not subscription:
        raise HTTPException(status_code=404, detail="কোনো সক্রিয় সাবস্ক্রিপশন নেই")
    return subscription


@router.post("/subscription/cancel", response_model=SubscriptionOut)
def cancel_subscription(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    subscription = db.scalar(
        select(Subscription).where(
            Subscription.user_id == current_user.id, Subscription.status == "active"
        )
    )
    if not subscription:
        raise HTTPException(status_code=404, detail="কোনো সক্রিয় সাবস্ক্রিপশন নেই")

    subscription.status = "cancelled"
    subscription.cancelled_at = _utcnow()
    _log_event(db, subscription.id, current_user.id, "cancelled")

    db.commit()
    db.refresh(subscription)
    return subscription


@router.get("/subscription/events", response_model=list[dict])
def get_my_subscription_events(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """সাবস্ক্রিপশনের সম্পূর্ণ ইতিহাস -- অডিট ট্রেইল দেখতে।"""
    stmt = select(SubscriptionEvent).where(SubscriptionEvent.user_id == current_user.id).order_by(
        SubscriptionEvent.occurred_at.desc()
    )
    events = list(db.scalars(stmt))
    return [
        {
            "id": e.id,
            "event_type": e.event_type,
            "event_data": e.event_data,
            "occurred_at": e.occurred_at.isoformat(),
        }
        for e in events
    ]


@router.get("/transactions", response_model=list[TransactionOut])
def list_my_transactions(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    stmt = select(Transaction).where(Transaction.user_id == current_user.id).order_by(
        Transaction.created_at.desc()
    )
    return list(db.scalars(stmt))


# ── Institutional Access ──


@router.post("/institutional-access", response_model=InstitutionalAccessCheckOut)
def check_institutional_access(
    payload: InstitutionalAccessCheckIn,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    ইমেইলের ডোমেইন অংশ দিয়ে চেক করে -- মিলে গেলে unlimited_articles
    entitlement স্বয়ংক্রিয় দিয়ে দেয় (দেখো Query নোট, ২.৪ — Institutional
    Domain লুকআপ প্যাটার্ন)।
    """
    domain = payload.email.split("@")[-1].lower()
    matched = db.scalar(select(InstitutionalDomain).where(InstitutionalDomain.domain_name == domain))

    if not matched:
        return InstitutionalAccessCheckOut(has_access=False)

    institution = matched.institution
    existing = db.scalar(
        select(UserEntitlement).where(
            UserEntitlement.user_id == current_user.id,
            UserEntitlement.feature_code == "unlimited_articles",
        )
    )
    if not existing:
        db.add(
            UserEntitlement(
                user_id=current_user.id,
                feature_code="unlimited_articles",
                expires_at=None,  # institutional access-এর মেয়াদ নেই যতক্ষণ ডোমেইন সক্রিয়
            )
        )
        db.commit()

    return InstitutionalAccessCheckOut(has_access=True, organization_name=institution.organization_name)


# ── In-App Purchase ──


@router.post("/iap/verify", response_model=IapOut, status_code=201)
def verify_iap(
    payload: IapVerifyIn,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    সততার নোট: এটা আসল Apple/Google রিসিট ভেরিফিকেশন করে না (production-এ
    App Store Server API বা Google Play Developer API দিয়ে রিসিট যাচাই করার
    কথা) -- এই স্ক্যাফোল্ডে is_verified=True সরাসরি সেট করে দেওয়া হচ্ছে,
    শুধু duplicate-prevention (composite unique original_transaction_id)
    ওয়ার্কফ্লো দেখানোর জন্য।
    """
    existing = db.scalar(
        select(InAppPurchase).where(
            InAppPurchase.original_transaction_id == payload.original_transaction_id
        )
    )
    if existing:
        raise HTTPException(status_code=400, detail="এই ট্রানজ্যাকশন আগেই প্রসেস করা হয়েছে")

    iap = InAppPurchase(
        user_id=current_user.id,
        plan_id=payload.plan_id,
        platform=payload.platform,
        original_transaction_id=payload.original_transaction_id,
        is_verified=True,  # সিমুলেটেড
    )
    db.add(iap)
    db.commit()
    db.refresh(iap)
    return iap


@router.get("/iap", response_model=list[IapOut])
def list_my_iap(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    stmt = select(InAppPurchase).where(InAppPurchase.user_id == current_user.id)
    return list(db.scalars(stmt))