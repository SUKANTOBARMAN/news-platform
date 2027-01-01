"""নতুন হোমপেজ: লোকেশন, গ্যালারি, হোম-স্লট, কলামিস্ট"""
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field


class GeoOut(BaseModel):
    model_config = {"from_attributes": True}
    id: int
    name: str
    slug: str


class DistrictOut(GeoOut):
    division_id: int


class UpazilaOut(GeoOut):
    district_id: int


class GeoIn(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    slug: str = Field(min_length=1, max_length=100)


class UpazilaBulkIn(BaseModel):
    names: list[str] = Field(min_length=1, max_length=200)


class GalleryItemIn(BaseModel):
    media_id: int | None = None
    video_url: str | None = Field(default=None, max_length=500)
    caption: str | None = Field(default=None, max_length=500)
    credit: str | None = Field(default=None, max_length=255)


class GalleryIn(BaseModel):
    kind: Literal["photo", "video"] = "photo"
    title: str = Field(min_length=1, max_length=300)
    slug: str = Field(min_length=1, max_length=300)
    description: str | None = None
    cover_media_id: int | None = None
    category_id: int | None = None
    is_featured: bool = False
    items: list[GalleryItemIn] = []


class GalleryUpdate(BaseModel):
    title: str | None = Field(default=None, max_length=300)
    slug: str | None = Field(default=None, max_length=300)
    description: str | None = None
    cover_media_id: int | None = None
    category_id: int | None = None
    is_featured: bool | None = None
    status: Literal["draft", "published"] | None = None
    items: list[GalleryItemIn] | None = None  # দিলে পুরো আইটেম তালিকা প্রতিস্থাপিত হয় (ক্রম = তালিকার ক্রম)


class GalleryItemOut(BaseModel):
    id: int
    media_id: int | None = None
    url: str | None = None
    video_url: str | None = None
    caption: str | None = None
    credit: str | None = None
    sort_order: int


class GalleryOut(BaseModel):
    id: int
    kind: str
    title: str
    slug: str
    description: str | None = None
    cover_url: str | None = None
    status: str
    is_featured: bool
    published_at: datetime | None = None
    item_count: int = 0
    items: list[GalleryItemOut] | None = None


class SlotItemIn(BaseModel):
    article_id: int
    pinned_until: datetime | None = None


class SlotsIn(BaseModel):
    items: list[SlotItemIn] = Field(max_length=12)


class ColumnistIn(BaseModel):
    name: str = Field(min_length=1, max_length=150)
    slug: str = Field(min_length=1, max_length=150)
    bio: str | None = Field(default=None, max_length=500)
    photo_media_id: int | None = None
    user_id: int | None = None
    is_active: bool = True


class ColumnistUpdate(BaseModel):
    name: str | None = Field(default=None, max_length=150)
    slug: str | None = Field(default=None, max_length=150)
    bio: str | None = Field(default=None, max_length=500)
    photo_media_id: int | None = None
    user_id: int | None = None
    is_active: bool | None = None


class ColumnistOut(BaseModel):
    id: int
    name: str
    slug: str
    bio: str | None = None
    photo_url: str | None = None
    is_active: bool = True
