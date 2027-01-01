"""
Module 12 — Marketing, Notifications & Interactive (মূল অংশ)
টেবিল: notifications, polls, poll_options, poll_votes

নোট — সরলীকরণ: Newsletter/Subscriber/NewsletterSubscriber, PushNotification
ক্যাম্পেইন, NotificationLog আপাতত বাদ দেওয়া হয়েছে (পরে যোগ হবে)।
"""
from datetime import datetime

from sqlalchemy import ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, TimestampMixin, SoftDeleteMixin


class Notification(Base):
    """ইন-অ্যাপ নোটিফিকেশন -- বেল আইকনে যা দেখায় (শুধু created_at দরকার)।"""

    __tablename__ = "notifications"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    type: Mapped[str] = mapped_column(String(100))
    # ArticlePublishedNotification, CommentReplyNotification ইত্যাদি
    title: Mapped[str] = mapped_column(String(255))
    body: Mapped[str | None] = mapped_column(Text, nullable=True)
    action_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    read_at: Mapped[datetime | None] = mapped_column(nullable=True)
    created_at: Mapped[datetime] = mapped_column()


class Poll(Base, TimestampMixin, SoftDeleteMixin):
    """পাঠক পোল -- এমবেডেড বা স্ট্যান্ডঅ্যালোন।"""

    __tablename__ = "polls"

    id: Mapped[int] = mapped_column(primary_key=True)
    question: Mapped[str] = mapped_column(String(500))
    article_id: Mapped[int | None] = mapped_column(ForeignKey("articles.id"), nullable=True)
    is_active: Mapped[bool] = mapped_column(default=True)
    total_votes: Mapped[int] = mapped_column(default=0)

    options: Mapped[list["PollOption"]] = relationship(
        back_populates="poll", order_by="PollOption.sort_order", cascade="all, delete-orphan"
    )


class PollOption(Base):
    """পোলের একটা অপশন।"""

    __tablename__ = "poll_options"

    id: Mapped[int] = mapped_column(primary_key=True)
    poll_id: Mapped[int] = mapped_column(ForeignKey("polls.id"))
    option_text: Mapped[str] = mapped_column(String(500))
    vote_count: Mapped[int] = mapped_column(default=0)
    sort_order: Mapped[int] = mapped_column(default=0)

    poll: Mapped["Poll"] = relationship(back_populates="options")


class PollVote(Base):
    """প্রতিটা ভোটের রেকর্ড -- ডিডুপ্লিকেশনের জন্য (একই ইউজার দুইবার ভোট দিতে পারবে না)।"""

    __tablename__ = "poll_votes"

    id: Mapped[int] = mapped_column(primary_key=True)
    poll_id: Mapped[int] = mapped_column(ForeignKey("polls.id"))
    poll_option_id: Mapped[int] = mapped_column(ForeignKey("poll_options.id"))
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    created_at: Mapped[datetime] = mapped_column()