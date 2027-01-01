"""
Module 5 — Taxonomy & Discovery schema
"""
from pydantic import BaseModel


# ── Category ──
class CategoryBase(BaseModel):
    name: str
    slug: str
    locale: str = "bn"
    description: str | None = None
    seo_description: str | None = None
    color_hex: str | None = None
    icon_name: str | None = None
    is_menu_item: bool = False
    is_sensitive: bool = False
    sort_order: int = 0


class CategoryCreate(CategoryBase):
    parent_id: int | None = None
    show_on_homepage: bool = False


class CategoryUpdate(BaseModel):
    name: str | None = None
    parent_id: int | None = None
    description: str | None = None
    seo_description: str | None = None
    color_hex: str | None = None
    icon_name: str | None = None
    is_menu_item: bool | None = None
    is_sensitive: bool | None = None
    sort_order: int | None = None
    show_on_homepage: bool | None = None


class CategoryOut(CategoryBase):
    model_config = {"from_attributes": True}

    id: int
    parent_id: int | None = None
    materialized_path: str
    show_on_homepage: bool = False


# ── Tag ──
class TagCreate(BaseModel):
    name: str
    slug: str
    locale: str = "bn"


class TagOut(BaseModel):
    model_config = {"from_attributes": True}

    id: int
    name: str
    slug: str
    locale: str
    article_count: int


# ── Topic ──
class TopicCreate(BaseModel):
    name: str
    slug: str
    description: str | None = None
    is_trending: bool = False
    is_active: bool = True


class TopicUpdate(BaseModel):
    name: str | None = None
    description: str | None = None
    is_trending: bool | None = None
    is_active: bool | None = None


class TopicOut(BaseModel):
    model_config = {"from_attributes": True}

    id: int
    name: str
    slug: str
    description: str | None = None
    is_trending: bool
    is_active: bool


class TagUpdate(BaseModel):
    name: str | None = None
    slug: str | None = None
    locale: str | None = None


class CategoryReorderIn(BaseModel):
    category_ids: list[int]  # নতুন ক্রম অনুযায়ী (একই প্যারেন্টের ভাই-বোন)
