"""
Module 18 — Editorial Workflow — Newsroom CMS
টেবিল: editorial_desks, story_pitches, editorial_assignments
"""
from datetime import datetime

from sqlalchemy import ForeignKey, String, Text, UniqueConstraint, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, TimestampMixin


class EditorialDesk(Base, TimestampMixin):
    """নিউজরুমের সাংগঠনিক ইউনিট (National Desk, Sports Desk)।"""

    __tablename__ = "editorial_desks"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(255))
    slug: Mapped[str] = mapped_column(String(100), unique=True)
    parent_desk_id: Mapped[int | None] = mapped_column(ForeignKey("editorial_desks.id"), nullable=True)
    desk_head_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    is_active: Mapped[bool] = mapped_column(default=True)
    # বিলম্ব ধরার সীমা (ঘণ্টা): রিভিউতে/ফ্যাক্ট-চেকে এবং অনুমোদিত-অপেক্ষায় — ডেস্কভেদে বদলানো যায়
    review_sla_hours: Mapped[int] = mapped_column(default=4, server_default="4")
    approve_sla_hours: Mapped[int] = mapped_column(default=2, server_default="2")


DESK_ROLES = ("head", "editor", "reporter", "photographer", "publisher")


class EditorialDeskMember(Base):
    """ডেস্কের সদস্য ও ভূমিকা। একজন একাধিক ডেস্কে থাকতে পারেন।"""

    __tablename__ = "editorial_desk_members"
    __table_args__ = (UniqueConstraint("desk_id", "user_id", name="uq_desk_member"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    desk_id: Mapped[int] = mapped_column(ForeignKey("editorial_desks.id"), index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    role: Mapped[str] = mapped_column(String(20), default="reporter")
    created_at: Mapped[datetime] = mapped_column(server_default=func.now())


class EditorialDeskCategory(Base):
    """ক্যাটাগরি → ডেস্ক (একটি ক্যাটাগরি একটিমাত্র ডেস্কের)। নতুন লেখায় ডেস্ক স্বয়ংক্রিয় বসে।"""

    __tablename__ = "editorial_desk_categories"

    id: Mapped[int] = mapped_column(primary_key=True)
    desk_id: Mapped[int] = mapped_column(ForeignKey("editorial_desks.id"), index=True)
    category_id: Mapped[int] = mapped_column(ForeignKey("categories.id"), unique=True)


class StoryPitch(Base, TimestampMixin):
    """রিপোর্টারের প্রস্তাবিত স্টোরি -- এডিটোরিয়াল অনুমোদনের আগে।"""

    __tablename__ = "story_pitches"

    id: Mapped[int] = mapped_column(primary_key=True)
    pitched_by: Mapped[int] = mapped_column(ForeignKey("users.id"))
    desk_id: Mapped[int] = mapped_column(ForeignKey("editorial_desks.id"))
    headline_draft: Mapped[str] = mapped_column(String(500))
    pitch_text: Mapped[str] = mapped_column(Text)
    status: Mapped[str] = mapped_column(String(20), default="pending")
    # pending, approved, rejected, assigned, withdrawn
    reviewed_by: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    feedback: Mapped[str | None] = mapped_column(Text, nullable=True)
    resulted_in_article_id: Mapped[int | None] = mapped_column(ForeignKey("articles.id"), nullable=True)


class EditorialAssignment(Base, TimestampMixin):
    """এডিটর থেকে রিপোর্টারের কাছে ফর্মাল স্টোরি অ্যাসাইনমেন্ট।"""

    __tablename__ = "editorial_assignments"

    id: Mapped[int] = mapped_column(primary_key=True)
    article_id: Mapped[int | None] = mapped_column(ForeignKey("articles.id"), nullable=True)
    pitch_id: Mapped[int | None] = mapped_column(ForeignKey("story_pitches.id"), nullable=True)
    desk_id: Mapped[int] = mapped_column(ForeignKey("editorial_desks.id"))
    assigned_to: Mapped[int] = mapped_column(ForeignKey("users.id"))
    assigned_by: Mapped[int] = mapped_column(ForeignKey("users.id"))
    story_brief: Mapped[str] = mapped_column(Text)
    deadline: Mapped[datetime] = mapped_column()
    priority: Mapped[str] = mapped_column(String(20), default="normal")
    # low, normal, high, urgent, breaking
    status: Mapped[str] = mapped_column(String(20), default="active")
    # active, submitted, in_editing, completed, cancelled
    completed_at: Mapped[datetime | None] = mapped_column(nullable=True)

class SpellingWord(Base):
    """সম্পাদকীয় ব্যতিক্রম অভিধান: ব্যক্তি/স্থান/সংস্থার নাম ইত্যাদি, যা বানান-পরীক্ষায় ভুল ধরা হবে না।"""

    __tablename__ = "spelling_words"

    id: Mapped[int] = mapped_column(primary_key=True)
    word: Mapped[str] = mapped_column(String(100), unique=True, index=True)
    created_by: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    created_at: Mapped[datetime] = mapped_column(server_default=func.now())
