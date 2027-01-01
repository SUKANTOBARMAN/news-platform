"""
Module 15 — Integrity, Syndication & Events (মূল অংশ)
টেবিল: fact_checks, article_corrections, events, ticket_tiers, event_attendees

নোট — সরলীকরণ: WireSource/WireIngestion (নিউজ ওয়্যার ইনজেশন), SyndicationPartner/
OutboundFeed/SyndicatedArticle, SocialAccount/SocialPost আপাতত বাদ দেওয়া হয়েছে
(এগুলো external integration-নির্ভর, প্রথম পাসে দরকার নেই)।
"""
from datetime import datetime

from sqlalchemy import ForeignKey, JSON, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, TimestampMixin, SoftDeleteMixin


class FactCheck(Base, TimestampMixin):
    """নির্দিষ্ট দাবি (claim) যাচাইয়ের রেকর্ড।"""

    __tablename__ = "fact_checks"

    id: Mapped[int] = mapped_column(primary_key=True)
    article_id: Mapped[int | None] = mapped_column(ForeignKey("articles.id"), nullable=True)
    claim: Mapped[str] = mapped_column(Text)
    claimant: Mapped[str | None] = mapped_column(String(255), nullable=True)
    rating: Mapped[str] = mapped_column(String(20))
    # true, mostly_true, half_true, mostly_false, false, misleading, unverifiable
    review_body: Mapped[str] = mapped_column(Text)
    reviewer_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    published_at: Mapped[datetime | None] = mapped_column(nullable=True)


class ArticleCorrection(Base, TimestampMixin):
    """পাবলিশড আর্টিকেলে সংশোধনী ও এডিটর নোট।"""

    __tablename__ = "article_corrections"

    id: Mapped[int] = mapped_column(primary_key=True)
    article_id: Mapped[int] = mapped_column(ForeignKey("articles.id"))
    editor_note: Mapped[str | None] = mapped_column(Text, nullable=True)
    original_text: Mapped[str | None] = mapped_column(Text, nullable=True)
    corrected_text: Mapped[str | None] = mapped_column(Text, nullable=True)
    correction_type: Mapped[str] = mapped_column(String(20), default="correction")
    # correction, clarification, retraction, update
    is_significant: Mapped[bool] = mapped_column(default=False)
    corrected_by: Mapped[int] = mapped_column(ForeignKey("users.id"))
    published_at: Mapped[datetime] = mapped_column()


class Event(Base, TimestampMixin, SoftDeleteMixin):
    """টিকেটেড রিডার ইভেন্ট (সেমিনার, কনফারেন্স, অ্যাওয়ার্ড)।"""

    __tablename__ = "events"

    id: Mapped[int] = mapped_column(primary_key=True)
    title: Mapped[str] = mapped_column(String(500))
    slug: Mapped[str] = mapped_column(String(500), unique=True, index=True)
    organizer_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    start_time: Mapped[datetime] = mapped_column()
    end_time: Mapped[datetime] = mapped_column()
    venue_name: Mapped[str | None] = mapped_column(String(255), nullable=True)
    is_virtual: Mapped[bool] = mapped_column(default=False)
    is_active: Mapped[bool] = mapped_column(default=True)
    cover_image_url: Mapped[str | None] = mapped_column(String(500), nullable=True)

    ticket_tiers: Mapped[list["TicketTier"]] = relationship(
        back_populates="event", cascade="all, delete-orphan"
    )


class TicketTier(Base, TimestampMixin):
    """ইভেন্টের মূল্য স্তর (General, VIP, Press, Student)।"""

    __tablename__ = "ticket_tiers"

    id: Mapped[int] = mapped_column(primary_key=True)
    event_id: Mapped[int] = mapped_column(ForeignKey("events.id"))
    tier_name: Mapped[str] = mapped_column(String(255))
    price: Mapped[float] = mapped_column(default=0.0)
    quantity_available: Mapped[int] = mapped_column()
    quantity_sold: Mapped[int] = mapped_column(default=0)

    event: Mapped["Event"] = relationship(back_populates="ticket_tiers")


class EventAttendee(Base, TimestampMixin):
    """ইভেন্ট টিকেট রেজিস্ট্রেশন ও চেক-ইন ট্র্যাকিং।"""

    __tablename__ = "event_attendees"

    id: Mapped[int] = mapped_column(primary_key=True)
    event_id: Mapped[int] = mapped_column(ForeignKey("events.id"))
    ticket_tier_id: Mapped[int] = mapped_column(ForeignKey("ticket_tiers.id"))
    user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    attendee_name: Mapped[str] = mapped_column(String(255))
    attendee_email: Mapped[str] = mapped_column(String(191))
    ticket_number: Mapped[str] = mapped_column(String(50), unique=True)
    is_checked_in: Mapped[bool] = mapped_column(default=False)

class SocialAccount(Base, TimestampMixin):
    """কানেক্টেড সোশ্যাল মিডিয়া অ্যাকাউন্ট -- অটো-পোস্টের জন্য।"""

    __tablename__ = "social_accounts"

    id: Mapped[int] = mapped_column(primary_key=True)
    platform: Mapped[str] = mapped_column(String(30))  # twitter, facebook, linkedin
    account_handle: Mapped[str] = mapped_column(String(255))
    access_token: Mapped[str] = mapped_column(String(500))
    # সততার নোট: বাস্তব প্রোডাকশনে এটা এনক্রিপ্ট করে রাখা উচিত (OAuth sensitive
    # data) -- এই স্ক্যাফোল্ডে সরলীকরণের জন্য plain text, কোনো encryption
    # library যোগ করা হয়নি।
    connected_by: Mapped[int] = mapped_column(ForeignKey("users.id"))
    is_active: Mapped[bool] = mapped_column(default=True)


class SocialPost(Base, TimestampMixin):
    """একটা আর্টিকেল সোশ্যাল মিডিয়ায় পোস্ট করার রেকর্ড।"""

    __tablename__ = "social_posts"

    id: Mapped[int] = mapped_column(primary_key=True)
    article_id: Mapped[int] = mapped_column(ForeignKey("articles.id"))
    social_account_id: Mapped[int] = mapped_column(ForeignKey("social_accounts.id"))
    custom_text: Mapped[str | None] = mapped_column(Text, nullable=True)
    status: Mapped[str] = mapped_column(String(20), default="pending")
    # pending, posted, failed
    external_post_id: Mapped[str | None] = mapped_column(String(255), nullable=True)
    posted_at: Mapped[datetime | None] = mapped_column(nullable=True)
    engagement_data: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    # {"likes": 10, "shares": 3} -- পরে sync করা যায়


class WireSource(Base, TimestampMixin):
    """বাইরের নিউজ ওয়্যার সার্ভিস (AP, Reuters, BSS ইত্যাদি)।"""

    __tablename__ = "wire_sources"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(255))
    source_type: Mapped[str] = mapped_column(String(30))  # ap, reuters, bss, custom
    api_endpoint: Mapped[str | None] = mapped_column(String(500), nullable=True)
    is_active: Mapped[bool] = mapped_column(default=True)


class WireIngestion(Base):
    """
    বাইরের ওয়্যার থেকে ইনজেস্ট হওয়া কনটেন্ট -- এডিটোরিয়াল রিভিউ ছাড়া
    কখনো সরাসরি পাবলিশ হয় না (শুধু created_at দরকার)।
    """

    __tablename__ = "wire_ingestions"
    __table_args__ = (UniqueConstraint("wire_source_id", "external_id", name="uq_wire_source_external"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    wire_source_id: Mapped[int] = mapped_column(ForeignKey("wire_sources.id"))
    external_id: Mapped[str] = mapped_column(String(255))
    # ডুপ্লিকেট ইনজেশন আটকাতে composite unique (wire_source_id, external_id)
    raw_content: Mapped[dict] = mapped_column(JSON)
    # {"headline": "...", "body": "...", "byline": "..."}
    status: Mapped[str] = mapped_column(String(20), default="pending")
    # pending, mapped, rejected
    mapped_article_id: Mapped[int | None] = mapped_column(ForeignKey("articles.id"), nullable=True)
    created_at: Mapped[datetime] = mapped_column()


class SyndicationPartner(Base, TimestampMixin):
    """যাদের কাছে আমাদের কনটেন্ট সিন্ডিকেট (বিক্রি/শেয়ার) করা হয়।"""

    __tablename__ = "syndication_partners"

    id: Mapped[int] = mapped_column(primary_key=True)
    partner_name: Mapped[str] = mapped_column(String(255))
    api_key: Mapped[str] = mapped_column(String(64))
    content_delay_hours: Mapped[int] = mapped_column(default=0)
    # পার্টনার দেরিতে পায়, exclusivity window রাখতে
    revenue_share_percentage: Mapped[float] = mapped_column(default=0.0)
    is_active: Mapped[bool] = mapped_column(default=True)


class SyndicatedArticle(Base):
    """একটা আর্টিকেল কোন পার্টনারের কাছে সিন্ডিকেট করা হয়েছে তার রেকর্ড (শুধু synced_at দরকার)।"""

    __tablename__ = "syndicated_articles"

    id: Mapped[int] = mapped_column(primary_key=True)
    article_id: Mapped[int] = mapped_column(ForeignKey("articles.id"))
    partner_id: Mapped[int] = mapped_column(ForeignKey("syndication_partners.id"))
    status: Mapped[str] = mapped_column(String(20), default="scheduled")
    # scheduled, synced, failed
    synced_at: Mapped[datetime | None] = mapped_column(nullable=True)