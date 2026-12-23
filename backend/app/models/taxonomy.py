"""
Module 5 — Taxonomy & Discovery
টেবিল: categories, tags, topics

পূর্ণ বিবরণের জন্য দেখো docs/project_documentation_redesigned.pdf, Module 5।

নোট — সরলীকরণ: মূল ব্লুপ্রিন্টে categories.cover_image_id ও ad_zone_default_id
media_assets/ad_zones টেবিলে FK ছিল -- সেই টেবিলগুলো এখনো (Module 4, 13)
ইমপ্লিমেন্ট হয়নি, তাই আপাতত এগুলো সাধারণ nullable int কলাম হিসেবে রাখা হয়েছে
(FK constraint ছাড়া)। যখন media/ads মডিউল ইমপ্লিমেন্ট হবে, তখন এগুলোকে
আসল ForeignKey-তে রূপান্তর করে একটা নতুন migration যোগ করতে হবে।
"""
from sqlalchemy import ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, TimestampMixin


class Category(Base, TimestampMixin):
    """
    হায়ারার্কিক্যাল কনটেন্ট ক্যাটাগরি, materialized_path সহ (দেখো ORM/Query নোট,
    "Materialized Path" অধ্যায় -- এক LIKE কুয়েরিতেই পুরো সাব-ট্রি পাওয়া যায়)।
    """

    __tablename__ = "categories"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(255))
    slug: Mapped[str] = mapped_column(String(255), unique=True, index=True)
    parent_id: Mapped[int | None] = mapped_column(
        ForeignKey("categories.id"), nullable=True
    )
    materialized_path: Mapped[str] = mapped_column(String(500), default="")
    locale: Mapped[str] = mapped_column(String(10), default="bn")
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    seo_description: Mapped[str | None] = mapped_column(String(300), nullable=True)
    color_hex: Mapped[str | None] = mapped_column(String(7), nullable=True)
    icon_name: Mapped[str | None] = mapped_column(String(100), nullable=True)
    cover_image_id: Mapped[int | None] = mapped_column(nullable=True)  # ভবিষ্যতে FK→media_assets.id
    is_menu_item: Mapped[bool] = mapped_column(default=False)
    is_sensitive: Mapped[bool] = mapped_column(default=False)
    ad_zone_default_id: Mapped[int | None] = mapped_column(nullable=True)  # ভবিষ্যতে FK→ad_zones.id
    sort_order: Mapped[int] = mapped_column(default=0)
    content_policy_notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    show_on_homepage: Mapped[bool] = mapped_column(default=False, server_default="0")

    children: Mapped[list["Category"]] = relationship(
        back_populates="parent", foreign_keys=[parent_id]
    )
    parent: Mapped["Category | None"] = relationship(
        back_populates="children", remote_side=[id], foreign_keys=[parent_id]
    )


class Tag(Base, TimestampMixin):
    """ফ্রি-ফর্ম আর্টিকেল ট্যাগ -- সূক্ষ্ম ডিসকভারির জন্য।"""

    __tablename__ = "tags"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(191))
    slug: Mapped[str] = mapped_column(String(191), unique=True, index=True)
    locale: Mapped[str] = mapped_column(String(10), default="bn")
    article_count: Mapped[int] = mapped_column(default=0)  # denormalized cache, রাতে sync হয়


class Topic(Base, TimestampMixin):
    """এডিটর-কিউরেটেড টপিক -- ট্যাগের চেয়ে বড় পরিসরের (যেমন 'নির্বাচন ২০২৬')।"""

    __tablename__ = "topics"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(255))
    slug: Mapped[str] = mapped_column(String(255), unique=True, index=True)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    cover_image_id: Mapped[int | None] = mapped_column(nullable=True)  # ভবিষ্যতে FK→media_assets.id
    is_trending: Mapped[bool] = mapped_column(default=False)
    is_active: Mapped[bool] = mapped_column(default=True)