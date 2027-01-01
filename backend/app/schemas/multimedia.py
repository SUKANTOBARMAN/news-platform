"""Module 11 — Multimedia & Live News schema"""
from datetime import datetime

from pydantic import BaseModel


class PodcastCreate(BaseModel):
    title: str
    slug: str
    description: str | None = None


class PodcastOut(BaseModel):
    model_config = {"from_attributes": True}
    id: int
    title: str
    slug: str
    description: str | None = None
    host_id: int
    is_active: bool
    cover_image_url: str | None = None


class PodcastEpisodeCreate(BaseModel):
    title: str
    slug: str
    description: str | None = None
    audio_asset_id: int | None = None
    episode_number: int | None = None
    duration_seconds: int | None = None


class PodcastEpisodeOut(BaseModel):
    model_config = {"from_attributes": True}
    id: int
    podcast_id: int
    title: str
    slug: str
    description: str | None = None
    audio_url: str | None = None
    episode_number: int | None = None
    duration_seconds: int | None = None
    published_at: datetime | None = None


class LiveEventCreate(BaseModel):
    title: str
    slug: str
    primary_category_id: int
    start_time: datetime
    is_breaking: bool = False


class LiveUpdateCreate(BaseModel):
    content: dict
    is_pinned: bool = False
    is_breaking: bool = False


class LiveUpdateOut(BaseModel):
    model_config = {"from_attributes": True}
    id: int
    content: dict
    is_pinned: bool
    is_breaking: bool
    published_at: datetime


class LiveEventOut(BaseModel):
    model_config = {"from_attributes": True}
    id: int
    title: str
    slug: str
    status: str
    start_time: datetime
    end_time: datetime | None = None
    is_breaking: bool
    updates: list[LiveUpdateOut] = []


class AudioArticleOut(BaseModel):
    model_config = {"from_attributes": True}
    id: int
    article_id: int
    audio_url: str | None = None
    voice_model: str
    duration_seconds: int | None = None
    language: str
    status: str

class PodcastUpdate(BaseModel):
    title: str | None = None
    slug: str | None = None
    description: str | None = None
    is_active: bool | None = None


class PodcastEpisodeUpdate(BaseModel):
    title: str | None = None
    slug: str | None = None
    description: str | None = None
    episode_number: int | None = None
    duration_seconds: int | None = None
    published_at: datetime | None = None


class LiveEventUpdate(BaseModel):
    title: str | None = None
    slug: str | None = None
    primary_category_id: int | None = None
    start_time: datetime | None = None
    is_breaking: bool | None = None


class LiveUpdateFlags(BaseModel):
    """লাইভ আপডেটের কনটেন্ট append-only; শুধু পিন/ব্রেকিং ফ্ল্যাগ বদলানো যায়।"""
    is_pinned: bool | None = None
    is_breaking: bool | None = None
