"""নতুন হোমপেজের জন্য: লোকেশন (বিভাগ/জেলা/উপজেলা), গ্যালারি (ছবি/ভিডিও), হোম-স্লট, কলামিস্ট।

টেবিল: geo_divisions, geo_districts, geo_upazilas, galleries, gallery_items, home_slots, columnists
"""
from datetime import datetime

from sqlalchemy import ForeignKey, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, TimestampMixin


class GeoDivision(Base):
    __tablename__ = "geo_divisions"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(100))
    slug: Mapped[str] = mapped_column(String(100), unique=True)


class GeoDistrict(Base):
    __tablename__ = "geo_districts"

    id: Mapped[int] = mapped_column(primary_key=True)
    division_id: Mapped[int] = mapped_column(ForeignKey("geo_divisions.id", ondelete="CASCADE"), index=True)
    name: Mapped[str] = mapped_column(String(100))
    slug: Mapped[str] = mapped_column(String(100), unique=True)


class GeoUpazila(Base):
    __tablename__ = "geo_upazilas"
    __table_args__ = (UniqueConstraint("district_id", "slug", name="uq_upazila_district_slug"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    district_id: Mapped[int] = mapped_column(ForeignKey("geo_districts.id", ondelete="CASCADE"), index=True)
    name: Mapped[str] = mapped_column(String(100))
    slug: Mapped[str] = mapped_column(String(100))


class Gallery(Base, TimestampMixin):
    """ছবির গ্যালারি (kind=photo) বা ভিডিও সংগ্রহ (kind=video)।"""
    __tablename__ = "galleries"

    id: Mapped[int] = mapped_column(primary_key=True)
    kind: Mapped[str] = mapped_column(String(10), default="photo", index=True)  # photo|video
    title: Mapped[str] = mapped_column(String(300))
    slug: Mapped[str] = mapped_column(String(300), unique=True)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    cover_media_id: Mapped[int | None] = mapped_column(ForeignKey("media_assets.id", ondelete="SET NULL"), nullable=True)
    category_id: Mapped[int | None] = mapped_column(ForeignKey("categories.id", ondelete="SET NULL"), nullable=True)
    status: Mapped[str] = mapped_column(String(15), default="draft", index=True)  # draft|published
    published_at: Mapped[datetime | None] = mapped_column(nullable=True)
    is_featured: Mapped[bool] = mapped_column(default=False)
    created_by: Mapped[int | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True)


class GalleryItem(Base):
    __tablename__ = "gallery_items"

    id: Mapped[int] = mapped_column(primary_key=True)
    gallery_id: Mapped[int] = mapped_column(ForeignKey("galleries.id", ondelete="CASCADE"), index=True)
    media_id: Mapped[int | None] = mapped_column(ForeignKey("media_assets.id", ondelete="SET NULL"), nullable=True)
    video_url: Mapped[str | None] = mapped_column(String(500), nullable=True)  # ভিডিওর জন্য (YouTube/Vimeo/ফাইল লিংক)
    caption: Mapped[str | None] = mapped_column(String(500), nullable=True)
    credit: Mapped[str | None] = mapped_column(String(255), nullable=True)
    sort_order: Mapped[int] = mapped_column(default=0)


class HomeSlot(Base, TimestampMixin):
    """সম্পাদকের হাতে বসানো হোমপেজ স্লট। জোনে কিছু না থাকলে/কম পড়লে স্বয়ংক্রিয় (সর্বশেষ) খবর ভরে।"""
    __tablename__ = "home_slots"
    __table_args__ = (UniqueConstraint("zone", "article_id", name="uq_home_slot_zone_article"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    zone: Mapped[str] = mapped_column(String(20), index=True)  # lead|left|mid|right
    article_id: Mapped[int] = mapped_column(ForeignKey("articles.id", ondelete="CASCADE"), index=True)
    position: Mapped[int] = mapped_column(default=0)
    pinned_until: Mapped[datetime | None] = mapped_column(nullable=True)  # এই সময়ের পর স্লট অচল
    created_by: Mapped[int | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True)


class Columnist(Base, TimestampMixin):
    __tablename__ = "columnists"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(150))
    slug: Mapped[str] = mapped_column(String(150), unique=True)
    bio: Mapped[str | None] = mapped_column(String(500), nullable=True)
    photo_media_id: Mapped[int | None] = mapped_column(ForeignKey("media_assets.id", ondelete="SET NULL"), nullable=True)
    user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    is_active: Mapped[bool] = mapped_column(default=True)
