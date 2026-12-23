"""
Module 10 — Behavioral Analytics & Retention (মূল অংশ — পেওয়াল মিটারিং)
টেবিল: read_histories

নোট — সরলীকরণ: মূল ব্লুপ্রিন্টে এই টেবিল মাসভিত্তিক পার্টিশনড (দেখো Query
নোট, অধ্যায় ১৯) -- এই প্রথম পাসে পার্টিশনিং বাদ দেওয়া হয়েছে (ডেটা কম থাকা
অবস্থায় দরকার নেই), স্কেল বাড়লে migration দিয়ে পার্টিশন যোগ করা যাবে।
BehavioralMetric, UserPreference, UserRecommendationProfile, ChurnLog আপাতত
বাদ দেওয়া হয়েছে।
"""
from datetime import datetime

from sqlalchemy import ForeignKey, String
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base


class ReadHistory(Base):
    """
    প্রতিটা আর্টিকেল-পড়া ইভেন্ট -- পেওয়াল মিটারিং-এর ভিত্তি (এই মাসে কয়টা
    আর্টিকেল পড়েছে গণনা করতে এখান থেকেই কুয়েরি হয়)।
    """

    __tablename__ = "read_histories"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    device_fingerprint: Mapped[str | None] = mapped_column(String(64), nullable=True)
    article_id: Mapped[int] = mapped_column(ForeignKey("articles.id"))
    read_at: Mapped[datetime] = mapped_column()