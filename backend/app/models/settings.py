"""
Module 3 — Global UI, Pages & Settings
টেবিল: settings, pages, menus, menu_items (Redirect আপাতত বাদ, পরে যোগ হবে)
"""
from datetime import datetime

from sqlalchemy import ForeignKey, JSON, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, TimestampMixin, SoftDeleteMixin


class Setting(Base, TimestampMixin):
    """key-value ফরম্যাটে সাইট-ওয়াইড কনফিগারেশন।"""

    __tablename__ = "settings"

    id: Mapped[int] = mapped_column(primary_key=True)
    key: Mapped[str] = mapped_column(String(191), unique=True)
    value: Mapped[str | None] = mapped_column(Text, nullable=True)
    type: Mapped[str] = mapped_column(String(20), default="string")
    # string, integer, boolean, json, color
    group: Mapped[str] = mapped_column(String(100), default="general")
    is_public: Mapped[bool] = mapped_column(default=False)


class Page(Base, TimestampMixin, SoftDeleteMixin):
    """স্ট্যাটিক CMS পেজ (About, Privacy Policy)।"""

    __tablename__ = "pages"

    id: Mapped[int] = mapped_column(primary_key=True)
    title: Mapped[str] = mapped_column(String(255))
    slug: Mapped[str] = mapped_column(String(255), unique=True, index=True)
    content: Mapped[dict] = mapped_column(JSON)
    meta_title: Mapped[str | None] = mapped_column(String(255), nullable=True)
    meta_description: Mapped[str | None] = mapped_column(String(300), nullable=True)
    is_active: Mapped[bool] = mapped_column(default=True)


class Menu(Base, TimestampMixin):
    """নেভিগেশন মেনু ডেফিনিশন (primary_nav, footer_nav)।"""

    __tablename__ = "menus"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(100))
    slug: Mapped[str] = mapped_column(String(100), unique=True)
    locale: Mapped[str] = mapped_column(String(10), default="bn")
    is_active: Mapped[bool] = mapped_column(default=True)

    items: Mapped[list["MenuItem"]] = relationship(
        back_populates="menu", order_by="MenuItem.sort_order", cascade="all, delete-orphan"
    )


class MenuItem(Base, TimestampMixin):
    """মেনুর ভেতরের আইটেম, নেস্টেড হায়ারার্কি সাপোর্ট করে।"""

    __tablename__ = "menu_items"

    id: Mapped[int] = mapped_column(primary_key=True)
    menu_id: Mapped[int] = mapped_column(ForeignKey("menus.id"))
    parent_id: Mapped[int | None] = mapped_column(ForeignKey("menu_items.id"), nullable=True)
    label: Mapped[str] = mapped_column(String(255))
    url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    sort_order: Mapped[int] = mapped_column(default=0)
    is_active: Mapped[bool] = mapped_column(default=True)

    menu: Mapped["Menu"] = relationship(back_populates="items")

class PageRevision(Base):
    """CMS পেজ বদলানোর আগের অবস্থার স্ন্যাপশট (ফেরত আনার জন্য)।"""

    __tablename__ = "page_revisions"

    id: Mapped[int] = mapped_column(primary_key=True)
    page_id: Mapped[int] = mapped_column(ForeignKey("pages.id"), index=True)
    title: Mapped[str] = mapped_column(String(255))
    content: Mapped[dict] = mapped_column(JSON)
    meta_title: Mapped[str | None] = mapped_column(String(255), nullable=True)
    meta_description: Mapped[str | None] = mapped_column(String(300), nullable=True)
    changed_by: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    created_at: Mapped[datetime] = mapped_column()
