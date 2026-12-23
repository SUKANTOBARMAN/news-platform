"""
Module 8 — Monetization, Paywall & B2B (মূল অংশ)
টেবিল: plans, subscriptions, transactions, user_entitlements

নোট — সরলীকরণ (প্রথম পাসে বাদ দেওয়া হয়েছে, পরে যোগ করা যাবে):
  paywall_rules (JSON rules ইঞ্জিন), subscription_events (event-sourcing লগ),
  institutional_accounts/ip_ranges/domains (B2B অ্যাক্সেস)।
"""
from datetime import datetime

from sqlalchemy import JSON, ForeignKey, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, TimestampMixin


class Plan(Base, TimestampMixin):
    """সাবস্ক্রিপশন প্ল্যান -- কী কী পাওয়া যাবে ও দাম।"""

    __tablename__ = "plans"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(255))
    slug: Mapped[str] = mapped_column(String(100), unique=True)
    price: Mapped[float] = mapped_column()
    currency: Mapped[str] = mapped_column(String(3), default="BDT")
    billing_cycle: Mapped[str] = mapped_column(String(20), default="monthly")
    # monthly, quarterly, annual, lifetime
    trial_days: Mapped[int] = mapped_column(default=0)
    features: Mapped[list] = mapped_column(JSON, default=list)
    # ["unlimited_articles", "no_ads", "podcast_access"] -- feature_code স্ট্রিং-এর তালিকা
    free_articles_per_month: Mapped[int | None] = mapped_column(nullable=True)
    is_active: Mapped[bool] = mapped_column(default=True)
    is_public: Mapped[bool] = mapped_column(default=True)
    sort_order: Mapped[int] = mapped_column(default=0)


class Subscription(Base, TimestampMixin):
    """সক্রিয় ও ঐতিহাসিক সাবস্ক্রিপশন রেকর্ড।"""

    __tablename__ = "subscriptions"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    plan_id: Mapped[int] = mapped_column(ForeignKey("plans.id"))
    status: Mapped[str] = mapped_column(String(20), default="active", index=True)
    # trialing, active, past_due, paused, cancelled, expired
    starts_at: Mapped[datetime] = mapped_column()
    ends_at: Mapped[datetime] = mapped_column()
    cancelled_at: Mapped[datetime | None] = mapped_column(nullable=True)

    plan: Mapped["Plan"] = relationship()


class Transaction(Base, TimestampMixin):
    """পেমেন্ট লেনদেনের রেকর্ড।"""

    __tablename__ = "transactions"

    id: Mapped[int] = mapped_column(primary_key=True)
    subscription_id: Mapped[int | None] = mapped_column(ForeignKey("subscriptions.id"), nullable=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    amount: Mapped[float] = mapped_column()
    currency: Mapped[str] = mapped_column(String(3), default="BDT")
    transaction_ref: Mapped[str] = mapped_column(String(255), unique=True)
    payment_gateway: Mapped[str] = mapped_column(String(30), default="dev_mock")
    # sslcommerz, bkash, nagad, dev_mock (টেস্ট/ডেভ-এর জন্য, আসল গেটওয়ে ইন্টিগ্রেশন পরে)
    status: Mapped[str] = mapped_column(String(20), default="completed")
    # pending, completed, failed, refunded


class UserEntitlement(Base, TimestampMixin):
    """ইউজার আসলে কী কী অ্যাক্সেস পাবে তার ডিরাইভড তালিকা।"""

    __tablename__ = "user_entitlements"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    feature_code: Mapped[str] = mapped_column(String(100))
    granted_by_subscription_id: Mapped[int | None] = mapped_column(
        ForeignKey("subscriptions.id"), nullable=True
    )
    expires_at: Mapped[datetime | None] = mapped_column(nullable=True)
    

class PaywallRule(Base, TimestampMixin):
    """
    JSON rules ইঞ্জিন -- নির্দিষ্ট শর্তে (ক্যাটাগরি/লোকেল) ভিন্ন ফ্রি-লিমিট।
    condition_logic উদাহরণ: {"category_id": 5} বা {"locale": "en"} বা {} (গ্লোবাল)
    """

    __tablename__ = "paywall_rules"

    id: Mapped[int] = mapped_column(primary_key=True)
    title: Mapped[str] = mapped_column(String(255))
    condition_logic: Mapped[dict] = mapped_column(JSON, default=dict)
    free_articles_override: Mapped[int | None] = mapped_column(nullable=True)
    priority: Mapped[int] = mapped_column(default=0)  # বেশি priority আগে চেক হয়
    is_active: Mapped[bool] = mapped_column(default=True)


class SubscriptionEvent(Base):
    """
    event-sourcing লগ -- সাবস্ক্রিপশনের জীবনচক্রের প্রতিটা ঘটনা (শুধু
    occurred_at দরকার, এটা append-only অডিট ট্রেইল)।
    """

    __tablename__ = "subscription_events"

    id: Mapped[int] = mapped_column(primary_key=True)
    subscription_id: Mapped[int] = mapped_column(ForeignKey("subscriptions.id"))
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    event_type: Mapped[str] = mapped_column(String(30))
    # created, cancelled, renewed, payment_failed, plan_changed
    event_data: Mapped[dict] = mapped_column(JSON, default=dict)
    occurred_at: Mapped[datetime] = mapped_column()


class InstitutionalAccount(Base, TimestampMixin):
    """B2B বাল্ক অ্যাক্সেস -- একটা প্রতিষ্ঠানের সব ইমেইল ডোমেইনের ইউজার স্বয়ংক্রিয় অ্যাক্সেস পায়।"""

    __tablename__ = "institutional_accounts"

    id: Mapped[int] = mapped_column(primary_key=True)
    organization_name: Mapped[str] = mapped_column(String(255))
    plan_id: Mapped[int] = mapped_column(ForeignKey("plans.id"))
    seats_allowed: Mapped[int] = mapped_column(default=100)
    is_active: Mapped[bool] = mapped_column(default=True)

    domains: Mapped[list["InstitutionalDomain"]] = relationship(
        back_populates="institution", cascade="all, delete-orphan"
    )


class InstitutionalDomain(Base):
    """একটা প্রতিষ্ঠানের অনুমোদিত ইমেইল ডোমেইন (যেমন du.ac.bd)।"""

    __tablename__ = "institutional_domains"

    id: Mapped[int] = mapped_column(primary_key=True)
    institution_id: Mapped[int] = mapped_column(ForeignKey("institutional_accounts.id"))
    domain_name: Mapped[str] = mapped_column(String(255), unique=True, index=True)

    institution: Mapped["InstitutionalAccount"] = relationship(back_populates="domains")


class InAppPurchase(Base, TimestampMixin):
    """মোবাইল IAP ভেরিফিকেশন -- App Store/Play Store রিসিট।"""

    __tablename__ = "in_app_purchases"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    plan_id: Mapped[int] = mapped_column(ForeignKey("plans.id"))
    platform: Mapped[str] = mapped_column(String(20))  # ios, android
    original_transaction_id: Mapped[str] = mapped_column(String(255), unique=True)
    # ডুপ্লিকেট রিসিট প্রসেসিং আটকায়
    is_verified: Mapped[bool] = mapped_column(default=False)
    # সার্ভার-সাইড ভেরিফিকেশন, ক্লায়েন্ট claim বিশ্বাস করা হয় না


