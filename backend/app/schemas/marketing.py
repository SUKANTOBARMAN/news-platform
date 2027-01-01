"""Module 12 — Marketing, Notifications & Interactive schema"""
from datetime import datetime

from pydantic import BaseModel


class NotificationCreate(BaseModel):
    user_id: int
    type: str
    title: str
    body: str | None = None
    action_url: str | None = None


class NotificationOut(BaseModel):
    model_config = {"from_attributes": True}
    id: int
    type: str
    title: str
    body: str | None = None
    action_url: str | None = None
    read_at: datetime | None = None
    created_at: datetime


class PollOptionCreate(BaseModel):
    option_text: str
    sort_order: int = 0


class PollOptionOut(BaseModel):
    model_config = {"from_attributes": True}
    id: int
    option_text: str
    vote_count: int
    sort_order: int


class PollCreate(BaseModel):
    question: str
    article_id: int | None = None
    options: list[PollOptionCreate]


class PollOut(BaseModel):
    model_config = {"from_attributes": True}
    id: int
    question: str
    article_id: int | None = None
    is_active: bool
    total_votes: int
    options: list[PollOptionOut] = []


class PollVoteIn(BaseModel):
    poll_option_id: int

class PollUpdate(BaseModel):
    question: str | None = None
    article_id: int | None = None
    is_active: bool | None = None
    options: list[PollOptionCreate] | None = None  # শুধু ভোট শুরুর আগে বদলানো যাবে
