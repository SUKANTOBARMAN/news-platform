"""
Module 19 — Revenue Analytics & Attribution
টেবিল: revenue_attribution, content_performance_snapshots
"""
from datetime import date, datetime

from sqlalchemy import Date, ForeignKey, String
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base


class RevenueAttribution(Base):
    """কোন কনটেন্ট/সোর্স সাবস্ক্রিপশন কনভার্সনের কারণ হলো (শুধু created_at দরকার)।"""

    __tablename__ = "revenue_attribution"

    id: Mapped[int] = mapped_column(primary_key=True)
    subscription_id: Mapped[int] = mapped_column(ForeignKey("subscriptions.id"))
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    attribution_source: Mapped[str] = mapped_column(String(30))
    # article_paywall, direct, organic_search, social, referral
    source_article_id: Mapped[int | None] = mapped_column(ForeignKey("articles.id"), nullable=True)
    attributed_revenue: Mapped[float] = mapped_column()
    created_at: Mapped[datetime] = mapped_column()


class ContentPerformanceSnapshot(Base):
    """প্রতিদিনের আর্টিকেল পারফরম্যান্স স্ন্যাপশট -- ট্রেন্ড অ্যানালাইসিসের জন্য।"""

    __tablename__ = "content_performance_snapshots"

    id: Mapped[int] = mapped_column(primary_key=True)
    article_id: Mapped[int] = mapped_column(ForeignKey("articles.id"))
    snapshot_date: Mapped[date] = mapped_column(Date)
    total_views: Mapped[int] = mapped_column(default=0)
    unique_views: Mapped[int] = mapped_column(default=0)
    subscriptions_attributed: Mapped[int] = mapped_column(default=0)
    ad_revenue_earned: Mapped[float] = mapped_column(default=0.0)
    created_at: Mapped[datetime] = mapped_column()