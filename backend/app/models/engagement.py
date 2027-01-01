"""
Module 9 — Reader Engagement & Gamification (মূল অংশ)
টেবিল: comments, comment_reactions, article_reactions, bookmarks, followings

নোট — সরলীকরণ: Puzzle/UserPuzzleSession (গেমিফিকেশন অংশ) আপাতত বাদ দেওয়া
হয়েছে, পরে আলাদা মডিউল হিসেবে যোগ করা যাবে।
"""
from datetime import datetime

from sqlalchemy import ForeignKey, JSON, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, TimestampMixin


class Comment(Base, TimestampMixin):
    """থ্রেডেড কমেন্ট, materialized_path দিয়ে দ্রুত থ্রেড-লোডিং।"""

    __tablename__ = "comments"

    id: Mapped[int] = mapped_column(primary_key=True)
    article_id: Mapped[int] = mapped_column(ForeignKey("articles.id"))
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    parent_id: Mapped[int | None] = mapped_column(ForeignKey("comments.id"), nullable=True)
    materialized_path: Mapped[str] = mapped_column(String(500), default="")
    body: Mapped[str] = mapped_column(Text)
    status: Mapped[str] = mapped_column(String(20), default="approved")
    # pending, approved, rejected, spam, hidden
    up_votes: Mapped[int] = mapped_column(default=0)
    down_votes: Mapped[int] = mapped_column(default=0)
    deleted_at: Mapped[datetime | None] = mapped_column(nullable=True)  # soft-delete

    replies: Mapped[list["Comment"]] = relationship(
        back_populates="parent", foreign_keys=[parent_id]
    )
    parent: Mapped["Comment | None"] = relationship(
        back_populates="replies", remote_side=[id], foreign_keys=[parent_id]
    )


class CommentReaction(Base):
    """কমেন্ট আপ/ডাউনভোট।"""

    __tablename__ = "comment_reactions"

    id: Mapped[int] = mapped_column(primary_key=True)
    comment_id: Mapped[int] = mapped_column(ForeignKey("comments.id"))
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    reaction_type: Mapped[str] = mapped_column(String(10))  # up, down
    created_at: Mapped[datetime] = mapped_column()


class ArticleReaction(Base):
    """আর্টিকেলে ইমোজি রিয়্যাকশন -- অ্যানোনিমাসও দিতে পারে (device_fingerprint দিয়ে)।"""

    __tablename__ = "article_reactions"

    id: Mapped[int] = mapped_column(primary_key=True)
    article_id: Mapped[int] = mapped_column(ForeignKey("articles.id"))
    user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    device_fingerprint: Mapped[str | None] = mapped_column(String(64), nullable=True)
    reaction_type: Mapped[str] = mapped_column(String(20))
    # like, love, insightful, angry, sad, wow
    created_at: Mapped[datetime] = mapped_column()


class Bookmark(Base, TimestampMixin):
    """সংরক্ষিত আর্টিকেল, ফোল্ডারে সংগঠিত।"""

    __tablename__ = "bookmarks"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    article_id: Mapped[int] = mapped_column(ForeignKey("articles.id"))
    folder_name: Mapped[str] = mapped_column(String(100), default="default")
    note: Mapped[str | None] = mapped_column(Text, nullable=True)


class Following(Base):
    """পলিমরফিক follow -- ইউজার লেখক/ক্যাটাগরি/টপিক ফলো করতে পারে।"""

    __tablename__ = "followings"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    followable_id: Mapped[int] = mapped_column()
    followable_type: Mapped[str] = mapped_column(String(50))  # User, Category, Topic
    created_at: Mapped[datetime] = mapped_column()


class Puzzle(Base, TimestampMixin):
    """ইন্টারঅ্যাক্টিভ পাজল/কুইজ -- এই প্রথম পাসে শুধু quiz/trivia টাইপ সাপোর্ট করা হচ্ছে।"""

    __tablename__ = "puzzles"

    id: Mapped[int] = mapped_column(primary_key=True)
    title: Mapped[str] = mapped_column(String(255))
    slug: Mapped[str] = mapped_column(String(255), unique=True, index=True)
    type: Mapped[str] = mapped_column(String(20), default="quiz")
    # crossword, word_search, sudoku, quiz, trivia (আপাতত quiz/trivia-ই কাজ করে)
    grid_data: Mapped[dict] = mapped_column(JSON)
    # quiz-এর জন্য: {"questions": [{"question": "...", "options": [...], "correct_index": 0}]}
    difficulty_level: Mapped[str] = mapped_column(String(20), default="medium")
    is_premium: Mapped[bool] = mapped_column(default=False)
    estimated_minutes: Mapped[int | None] = mapped_column(nullable=True)
    is_active: Mapped[bool] = mapped_column(default=True)


class UserPuzzleSession(Base, TimestampMixin):
    """একজন ইউজারের একটা পাজলের সাথে ইন্টারঅ্যাকশন সেশন।"""

    __tablename__ = "user_puzzle_sessions"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    puzzle_id: Mapped[int] = mapped_column(ForeignKey("puzzles.id"))
    progress_data: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    time_spent_seconds: Mapped[int] = mapped_column(default=0)
    is_completed: Mapped[bool] = mapped_column(default=False)
    score: Mapped[int | None] = mapped_column(nullable=True)
    completed_at: Mapped[datetime | None] = mapped_column(nullable=True)

class CommentReport(Base):
    """পাঠকের কমেন্ট রিপোর্ট — একই ইউজার একই কমেন্ট একবারই রিপোর্ট করতে পারে।"""

    __tablename__ = "comment_reports"
    __table_args__ = (UniqueConstraint("comment_id", "user_id", name="uq_comment_report_user"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    comment_id: Mapped[int] = mapped_column(ForeignKey("comments.id"), index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    reason: Mapped[str] = mapped_column(String(30))  # abuse, spam, misinformation, other
    note: Mapped[str | None] = mapped_column(String(500), nullable=True)
    status: Mapped[str] = mapped_column(String(20), default="open")  # open, dismissed, actioned
    created_at: Mapped[datetime] = mapped_column()
