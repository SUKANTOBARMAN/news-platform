"""Module 18 — Editorial Workflow schema"""
from datetime import datetime

from pydantic import BaseModel


class DeskCreate(BaseModel):
    name: str
    slug: str
    parent_desk_id: int | None = None
    desk_head_id: int | None = None


class DeskOut(BaseModel):
    model_config = {"from_attributes": True}
    id: int
    name: str
    slug: str
    parent_desk_id: int | None = None
    desk_head_id: int | None = None
    is_active: bool


class PitchCreate(BaseModel):
    desk_id: int
    headline_draft: str
    pitch_text: str


class PitchReviewIn(BaseModel):
    status: str  # approved, rejected
    feedback: str | None = None


class PitchOut(BaseModel):
    model_config = {"from_attributes": True}
    id: int
    pitched_by: int
    desk_id: int
    headline_draft: str
    pitch_text: str
    status: str
    reviewed_by: int | None = None
    feedback: str | None = None
    resulted_in_article_id: int | None = None
    created_at: datetime


class AssignmentCreate(BaseModel):
    desk_id: int
    assigned_to: int
    story_brief: str
    deadline: datetime
    priority: str = "normal"
    pitch_id: int | None = None
    article_id: int | None = None


class AssignmentOut(BaseModel):
    model_config = {"from_attributes": True}
    id: int
    desk_id: int
    assigned_to: int
    assigned_by: int
    story_brief: str
    deadline: datetime
    priority: str
    status: str
    pitch_id: int | None = None
    article_id: int | None = None
    completed_at: datetime | None = None


class DeskUpdate(BaseModel):
    name: str | None = None
    parent_desk_id: int | None = None
    desk_head_id: int | None = None
    is_active: bool | None = None


class PitchUpdate(BaseModel):
    desk_id: int | None = None
    headline_draft: str | None = None
    pitch_text: str | None = None


class AssignmentUpdate(BaseModel):
    story_brief: str | None = None
    deadline: datetime | None = None
    priority: str | None = None
    desk_id: int | None = None


class ReassignIn(BaseModel):
    assigned_to: int
    note: str | None = None


class DraftFromAssignmentIn(BaseModel):
    primary_category_id: int
    headline: str | None = None
    slug: str | None = None


class AssignmentListItem(AssignmentOut):
    is_overdue: bool = False
    assignee_name: str | None = None
    desk_name: str | None = None
    created_at: datetime | None = None


class PagedAssignments(BaseModel):
    items: list[AssignmentListItem]
    total: int
    skip: int
    limit: int
