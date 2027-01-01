"""
Module 11 — Multimedia & Live News (মূল অংশ)
টেবিল: podcasts, podcast_episodes, live_events, live_updates

নোট — সরলীকরণ: AudioArticle (TTS অডিও) আপাতত বাদ দেওয়া হয়েছে, পরে যোগ হবে।
"""
from datetime import datetime

from sqlalchemy import ForeignKey, JSON, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, TimestampMixin, SoftDeleteMixin


class Podcast(Base, TimestampMixin, SoftDeleteMixin):
    """পডকাস্ট শো/সিরিজ।"""

    __tablename__ = "podcasts"

    id: Mapped[int] = mapped_column(primary_key=True)
    title: Mapped[str] = mapped_column(String(255))
    slug: Mapped[str] = mapped_column(String(255), unique=True, index=True)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    host_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    is_active: Mapped[bool] = mapped_column(default=True)
    cover_image_url: Mapped[str | None] = mapped_column(String(500), nullable=True)

    episodes: Mapped[list["PodcastEpisode"]] = relationship(
        back_populates="podcast", cascade="all, delete-orphan"
    )


class PodcastEpisode(Base, TimestampMixin):
    """একটা পডকাস্টের নির্দিষ্ট এপিসোড।"""

    __tablename__ = "podcast_episodes"

    id: Mapped[int] = mapped_column(primary_key=True)
    podcast_id: Mapped[int] = mapped_column(ForeignKey("podcasts.id"))
    title: Mapped[str] = mapped_column(String(500))
    slug: Mapped[str] = mapped_column(String(500), unique=True, index=True)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    audio_asset_id: Mapped[int | None] = mapped_column(ForeignKey("media_assets.id"), nullable=True)
    audio_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    episode_number: Mapped[int | None] = mapped_column(nullable=True)
    duration_seconds: Mapped[int | None] = mapped_column(nullable=True)
    published_at: Mapped[datetime | None] = mapped_column(nullable=True)

    podcast: Mapped["Podcast"] = relationship(back_populates="episodes")


class LiveEvent(Base, TimestampMixin):
    """লাইভ নিউজ কভারেজ (নির্বাচন, প্রেস কনফারেন্স, দুর্যোগ)।"""

    __tablename__ = "live_events"

    id: Mapped[int] = mapped_column(primary_key=True)
    title: Mapped[str] = mapped_column(String(500))
    slug: Mapped[str] = mapped_column(String(500), unique=True, index=True)
    primary_category_id: Mapped[int] = mapped_column(ForeignKey("categories.id"))
    status: Mapped[str] = mapped_column(String(20), default="upcoming")
    # upcoming, live, ended, archived
    start_time: Mapped[datetime] = mapped_column()
    end_time: Mapped[datetime | None] = mapped_column(nullable=True)
    is_breaking: Mapped[bool] = mapped_column(default=False)

    updates: Mapped[list["LiveUpdate"]] = relationship(
        back_populates="live_event", order_by="LiveUpdate.published_at.desc()",
        cascade="all, delete-orphan",
    )


class LiveUpdate(Base):
    """লাইভ ইভেন্টের ভেতরের একটা আপডেট (append-only)।"""

    __tablename__ = "live_updates"

    id: Mapped[int] = mapped_column(primary_key=True)
    live_event_id: Mapped[int] = mapped_column(ForeignKey("live_events.id"))
    author_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    content: Mapped[dict] = mapped_column(JSON)  # {"type": "text", "text": "..."}
    is_pinned: Mapped[bool] = mapped_column(default=False)
    is_breaking: Mapped[bool] = mapped_column(default=False)
    published_at: Mapped[datetime] = mapped_column()

    live_event: Mapped["LiveEvent"] = relationship(back_populates="updates")


class AudioArticle(Base, TimestampMixin):
    """AI টেক্সট-টু-স্পিচ দিয়ে তৈরি আর্টিকেলের অডিও ভার্সন।"""

    __tablename__ = "audio_articles"

    id: Mapped[int] = mapped_column(primary_key=True)
    article_id: Mapped[int] = mapped_column(ForeignKey("articles.id"), unique=True)
    audio_asset_id: Mapped[int | None] = mapped_column(ForeignKey("media_assets.id"), nullable=True)
    audio_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    voice_model: Mapped[str] = mapped_column(String(100), default="openai_alloy")
    duration_seconds: Mapped[int | None] = mapped_column(nullable=True)
    language: Mapped[str] = mapped_column(String(10), default="bn")
    status: Mapped[str] = mapped_column(String(20), default="pending")
    # pending, processing, ready, failed