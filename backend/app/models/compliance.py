"""
Module 16 — Compliance, Logs & Mobile App (মূল অংশ)
টেবিল: user_consents, support_tickets, ticket_replies

নোট — সরলীকরণ: DataDeletionRequest, GdprDataExport, SeoMetadata, ActivityLog,
Webhook/WebhookLog, SecureTip/TipAttachment, InAppPurchase, OfflineDownload
আপাতত বাদ দেওয়া হয়েছে (পরে যোগ হবে)।
"""
from datetime import datetime

from sqlalchemy import ForeignKey, JSON, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, TimestampMixin


class UserConsent(Base):
    """GDPR/PDPA কনসেন্ট রেকর্ড, প্রতিটা কনসেন্ট টাইপের জন্য (শুধু granted_at দরকার)।"""

    __tablename__ = "user_consents"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    consent_type: Mapped[str] = mapped_column(String(50))
    # cookies_necessary, cookies_analytics, cookies_marketing, newsletter_email,
    # data_processing, terms_of_service, privacy_policy
    is_granted: Mapped[bool] = mapped_column()
    consent_version: Mapped[str] = mapped_column(String(20))
    granted_at: Mapped[datetime] = mapped_column()


class SupportTicket(Base, TimestampMixin):
    """কাস্টমার সাপোর্ট টিকেট সিস্টেম।"""

    __tablename__ = "support_tickets"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    ticket_number: Mapped[str] = mapped_column(String(20), unique=True)
    subject: Mapped[str] = mapped_column(String(500))
    issue_type: Mapped[str] = mapped_column(String(30))
    # billing, technical, content, subscription, account, other
    priority: Mapped[str] = mapped_column(String(20), default="normal")
    status: Mapped[str] = mapped_column(String(20), default="open")
    # open, in_progress, waiting_user, resolved, closed
    assigned_to: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)

    replies: Mapped[list["TicketReply"]] = relationship(
        back_populates="ticket", cascade="all, delete-orphan"
    )


class TicketReply(Base):
    """সাপোর্ট টিকেট থ্রেডের একটা মেসেজ (শুধু created_at দরকার)।"""

    __tablename__ = "ticket_replies"

    id: Mapped[int] = mapped_column(primary_key=True)
    ticket_id: Mapped[int] = mapped_column(ForeignKey("support_tickets.id"))
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    message: Mapped[str] = mapped_column(Text)
    is_internal_note: Mapped[bool] = mapped_column(default=False)
    created_at: Mapped[datetime] = mapped_column()

    ticket: Mapped["SupportTicket"] = relationship(back_populates="replies")


class DataDeletionRequest(Base, TimestampMixin):
    """GDPR right-to-erasure -- ইউজার নিজের অ্যাকাউন্ট ডিলিট করার অনুরোধ করে।"""

    __tablename__ = "data_deletion_requests"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    status: Mapped[str] = mapped_column(String(20), default="pending")
    # pending, processing, completed, rejected
    reason: Mapped[str | None] = mapped_column(Text, nullable=True)
    deletion_log: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    # কোন কোন রেকর্ড affected হলো তার প্রমাণ (audit trail)
    completed_at: Mapped[datetime | None] = mapped_column(nullable=True)


class GdprDataExport(Base, TimestampMixin):
    """GDPR right-to-portability -- ইউজারের সব ডেটার একটা এক্সপোর্ট ফাইল।"""

    __tablename__ = "gdpr_data_exports"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    status: Mapped[str] = mapped_column(String(20), default="pending")
    # pending, processing, ready, failed
    file_path: Mapped[str | None] = mapped_column(String(500), nullable=True)
    expires_at: Mapped[datetime | None] = mapped_column(nullable=True)
    # এক্সপোর্ট ফাইল সাধারণত ৭ দিন পর অটো-এক্সপায়ার হয়


class SeoMetadata(Base, TimestampMixin):
    """পলিমরফিক SEO ডেটা -- Article, Category, Page সবার জন্য একই টেবিল।"""

    __tablename__ = "seo_metadata"

    id: Mapped[int] = mapped_column(primary_key=True)
    seoable_id: Mapped[int] = mapped_column()
    seoable_type: Mapped[str] = mapped_column(String(50))  # Article, Category, Page
    meta_title: Mapped[str | None] = mapped_column(String(255), nullable=True)
    meta_description: Mapped[str | None] = mapped_column(String(300), nullable=True)
    canonical_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    featured_image_asset_id: Mapped[int | None] = mapped_column(
        ForeignKey("media_assets.id"), nullable=True
    )
    schema_markup: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    google_news_standout: Mapped[bool] = mapped_column(default=False)
    # সপ্তাহে সর্বোচ্চ ৭টা -- এই লিমিট চেক অ্যাপ্লিকেশন লেয়ারে করতে হবে


class ActivityLog(Base):
    """
    অ্যাডমিন/এডিটরের একশনের অডিট ট্রেইল -- append-only (শুধু created_at দরকার)।
    মূল ব্লুপ্রিন্টে এটা পার্টিশনড ছিল (মাসভিত্তিক), এই স্ক্যাফোল্ডে সরলীকৃত।
    """

    __tablename__ = "activity_logs"

    id: Mapped[int] = mapped_column(primary_key=True)
    actor_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    action: Mapped[str] = mapped_column(String(100))
    # role.assigned, role.removed, plan.created, plan.deactivated, paywall_rule.toggled ইত্যাদি
    entity_type: Mapped[str] = mapped_column(String(50))
    entity_id: Mapped[int] = mapped_column()
    old_data: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    new_data: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    created_at: Mapped[datetime] = mapped_column()  


class Webhook(Base, TimestampMixin):
    """বাইরের সিস্টেমে ইভেন্ট পাঠানোর জন্য আউটবাউন্ড webhook কনফিগারেশন।"""

    __tablename__ = "webhooks"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(255))
    target_url: Mapped[str] = mapped_column(String(500))
    event_type: Mapped[str] = mapped_column(String(50))
    # article.published, comment.created, subscription.cancelled ইত্যাদি
    secret_key: Mapped[str] = mapped_column(String(64))
    # HMAC সাইনিং-এর জন্য -- পেলোড tampered না তা রিসিভার ভেরিফাই করতে পারে
    is_active: Mapped[bool] = mapped_column(default=True)


class WebhookLog(Base):
    """প্রতিটা ডেলিভারি চেষ্টার লগ (শুধু created_at দরকার)।"""

    __tablename__ = "webhook_logs"

    id: Mapped[int] = mapped_column(primary_key=True)
    webhook_id: Mapped[int] = mapped_column(ForeignKey("webhooks.id"))
    event_type: Mapped[str] = mapped_column(String(50))
    payload: Mapped[dict] = mapped_column(JSON)
    response_status: Mapped[int | None] = mapped_column(nullable=True)
    is_success: Mapped[bool] = mapped_column(default=False)
    error_message: Mapped[str | None] = mapped_column(String(500), nullable=True)
    created_at: Mapped[datetime] = mapped_column() 

class SecureTip(Base, TimestampMixin):
    """
    অ্যানোনিমাস হুইসেলব্লোয়ার টিপ -- এনক্রিপ্টেড।
    সততার নোট: এই স্ক্যাফোল্ডে message আসলে এনক্রিপ্ট করা হচ্ছে না (কোনো
    encryption library যোগ করা হয়নি) -- production-এ encrypted_message ও
    encryption_key_id দিয়ে key rotation সাপোর্ট করা উচিত (দেখো মূল ব্লুপ্রিন্ট
    নোট)। এই সরলীকৃত ভার্সনে plain text message রাখা হচ্ছে শুধু ওয়ার্কফ্লো
    দেখানোর জন্য -- production-এ এটা কখনো plain text থাকা উচিত না।
    """

    __tablename__ = "secure_tips"

    id: Mapped[int] = mapped_column(primary_key=True)
    anonymous_tracking_code: Mapped[str] = mapped_column(String(64), unique=True, index=True)
    # পরিচয় প্রকাশ না করেই follow-up করার জন্য
    message: Mapped[str] = mapped_column(Text)
    category: Mapped[str] = mapped_column(String(50), default="general")
    # corruption, safety, editorial_concern, general
    status: Mapped[str] = mapped_column(String(20), default="new")
    # new, reviewing, investigating, closed
    assigned_to: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)



class OfflineDownload(Base, TimestampMixin):
    """অফলাইন রিডিং ডাউনলোড ট্র্যাকিং -- প্রিমিয়াম অফলাইন অ্যাক্সেসেরও সীমা থাকতে পারে।"""

    __tablename__ = "offline_downloads"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    article_id: Mapped[int | None] = mapped_column(ForeignKey("articles.id"), nullable=True)
    epaper_id: Mapped[int | None] = mapped_column(nullable=True)  # Module 14 (Epaper) এখনো ইমপ্লিমেন্ট হয়নি
    podcast_episode_id: Mapped[int | None] = mapped_column(ForeignKey("podcast_episodes.id"), nullable=True)
    expires_at: Mapped[datetime | None] = mapped_column(nullable=True)