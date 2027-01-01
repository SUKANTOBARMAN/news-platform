"""
Module 13 — Ads, Commerce & Classifieds (মূল অংশ)
টেবিল: ad_zones, ad_campaigns, classified_categories, classified_ads

নোট — সরলীকরণ: ad_analytics (দৈনিক agregated পারফরম্যান্স), Product/ArticleProduct
(অ্যাফিলিয়েট) আপাতত বাদ দেওয়া হয়েছে, পরে যোগ হবে।
"""
from datetime import date, datetime

from sqlalchemy import Date, ForeignKey, JSON, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, TimestampMixin, SoftDeleteMixin


class AdZone(Base, TimestampMixin):
    """বিজ্ঞাপন জোন ডেফিনিশন (Homepage Hero, Article Sidebar)।"""

    __tablename__ = "ad_zones"

    id: Mapped[int] = mapped_column(primary_key=True)
    zone_name: Mapped[str] = mapped_column(String(100))
    slug: Mapped[str] = mapped_column(String(100), unique=True)
    width: Mapped[int | None] = mapped_column(nullable=True)
    height: Mapped[int | None] = mapped_column(nullable=True)
    is_active: Mapped[bool] = mapped_column(default=True)


class AdCampaign(Base, TimestampMixin):
    """বিজ্ঞাপন ক্যাম্পেইন -- বাজেট ও টার্গেটিং সহ।"""

    __tablename__ = "ad_campaigns"

    id: Mapped[int] = mapped_column(primary_key=True)
    title: Mapped[str] = mapped_column(String(255))
    client_name: Mapped[str] = mapped_column(String(255))
    ad_zone_id: Mapped[int] = mapped_column(ForeignKey("ad_zones.id"))
    target_url: Mapped[str] = mapped_column(String(500))
    start_date: Mapped[date] = mapped_column(Date)
    end_date: Mapped[date] = mapped_column(Date)
    total_budget: Mapped[float | None] = mapped_column(nullable=True)
    spent_amount: Mapped[float] = mapped_column(default=0.0)
    is_active: Mapped[bool] = mapped_column(default=True)


class ClassifiedCategory(Base, TimestampMixin):
    """শ্রেণীবদ্ধ বিজ্ঞাপনের ক্যাটাগরি (nested)।"""

    __tablename__ = "classified_categories"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(255))
    slug: Mapped[str] = mapped_column(String(255), unique=True)
    parent_id: Mapped[int | None] = mapped_column(ForeignKey("classified_categories.id"), nullable=True)
    is_active: Mapped[bool] = mapped_column(default=True)


class ClassifiedAd(Base, TimestampMixin, SoftDeleteMixin):
    """ইউজার-পোস্টেড শ্রেণীবদ্ধ বিজ্ঞাপন।"""

    __tablename__ = "classified_ads"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    category_id: Mapped[int] = mapped_column(ForeignKey("classified_categories.id"))
    title: Mapped[str] = mapped_column(String(500))
    description: Mapped[str] = mapped_column(Text)
    price: Mapped[float | None] = mapped_column(nullable=True)
    location: Mapped[str | None] = mapped_column(String(255), nullable=True)
    contact_info: Mapped[dict] = mapped_column(JSON)
    status: Mapped[str] = mapped_column(String(20), default="pending")
    # pending, active, expired, sold, removed
    views_count: Mapped[int] = mapped_column(default=0)
    expires_at: Mapped[datetime | None] = mapped_column(nullable=True)
    cover_image_url: Mapped[str | None] = mapped_column(String(500), nullable=True)