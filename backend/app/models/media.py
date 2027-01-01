"""
Module 4 — Digital Asset Management & AI (মূল অংশ)
টেবিল: media_assets

নোট — সরলীকরণ (প্রথম পাসে বাদ দেওয়া হয়েছে, পরে যোগ করা যাবে):
  media_renditions (থাম্বনেইল/রিসাইজ ভ্যারিয়েন্ট -- Pillow লাগবে, এখনো
  requirements.txt-এ নেই), video_transcodings, ai_metadata, article_embeddings।

আপাতত ফাইল লোকাল ডিস্কে (backend/uploads/) সংরক্ষিত হয় -- প্রোডাকশনে এটা
S3/DigitalOcean Spaces-এ যাবে, তখন শুধু save_file() ফাংশনটা বদলাতে হবে,
বাকি কোড অপরিবর্তিত থাকবে (abstraction এভাবেই রাখা হয়েছে)।
"""
from sqlalchemy import JSON, ForeignKey, String
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, TimestampMixin


class MediaAsset(Base, TimestampMixin):
    """প্রতিটা আপলোড হওয়া ফাইলের মাস্টার রেকর্ড।"""

    __tablename__ = "media_assets"

    id: Mapped[int] = mapped_column(primary_key=True)
    uploader_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    original_filename: Mapped[str] = mapped_column(String(255))
    file_path: Mapped[str] = mapped_column(String(500))  # uploads/ থেকে relative path
    mime_type: Mapped[str] = mapped_column(String(100))
    file_size: Mapped[int] = mapped_column()  # বাইটে
    width: Mapped[int | None] = mapped_column(nullable=True)
    height: Mapped[int | None] = mapped_column(nullable=True)
    alt_text: Mapped[str | None] = mapped_column(String(500), nullable=True)
    caption: Mapped[str | None] = mapped_column(String(500), nullable=True)
    status: Mapped[str] = mapped_column(String(20), default="ready")
    focal_x: Mapped[float] = mapped_column(default=50.0)  
    focal_y: Mapped[float] = mapped_column(default=50.0)
    variants: Mapped[dict | None] = mapped_column(JSON, nullable=True)  # {"400": "uploads/v/..webp", ...}  
    