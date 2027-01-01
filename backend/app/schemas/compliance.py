"""Module 16 — Compliance, Logs & Mobile App schema"""
from datetime import datetime

from pydantic import BaseModel


class ConsentIn(BaseModel):
    consent_type: str
    is_granted: bool
    consent_version: str = "v1.0"


class ConsentOut(BaseModel):
    model_config = {"from_attributes": True}
    id: int
    consent_type: str
    is_granted: bool
    consent_version: str
    granted_at: datetime


class TicketCreate(BaseModel):
    subject: str
    issue_type: str
    priority: str = "normal"


class TicketReplyCreate(BaseModel):
    message: str
    is_internal_note: bool = False


class TicketReplyOut(BaseModel):
    model_config = {"from_attributes": True}
    id: int
    user_id: int
    message: str
    is_internal_note: bool
    created_at: datetime


class TicketOut(BaseModel):
    model_config = {"from_attributes": True}
    id: int
    ticket_number: str
    subject: str
    issue_type: str
    priority: str
    status: str
    assigned_to: int | None = None
    replies: list[TicketReplyOut] = []

class DeletionRequestCreate(BaseModel):
    reason: str | None = None


class DeletionRequestOut(BaseModel):
    model_config = {"from_attributes": True}
    id: int
    status: str
    reason: str | None = None
    completed_at: datetime | None = None
    created_at: datetime


class DataExportOut(BaseModel):
    model_config = {"from_attributes": True}
    id: int
    status: str
    file_path: str | None = None
    expires_at: datetime | None = None
    created_at: datetime


class SeoMetadataUpsertIn(BaseModel):
    meta_title: str | None = None
    meta_description: str | None = None
    canonical_url: str | None = None
    featured_image_asset_id: int | None = None
    google_news_standout: bool = False


class SeoMetadataOut(BaseModel):
    model_config = {"from_attributes": True}
    id: int
    seoable_id: int
    seoable_type: str
    meta_title: str | None = None
    meta_description: str | None = None
    canonical_url: str | None = None
    featured_image_asset_id: int | None = None
    google_news_standout: bool


class ActivityLogOut(BaseModel):
    model_config = {"from_attributes": True}
    id: int
    actor_id: int | None = None
    action: str
    entity_type: str
    entity_id: int
    old_data: dict | None = None
    new_data: dict | None = None
    created_at: datetime

class WebhookCreate(BaseModel):
    name: str
    target_url: str
    event_type: str


class WebhookOut(BaseModel):
    model_config = {"from_attributes": True}
    id: int
    name: str
    target_url: str
    event_type: str
    secret_key: str
    is_active: bool


class WebhookLogOut(BaseModel):
    model_config = {"from_attributes": True}
    id: int
    webhook_id: int
    event_type: str
    payload: dict
    response_status: int | None = None
    is_success: bool
    error_message: str | None = None
    created_at: datetime

class TipSubmitIn(BaseModel):
    message: str
    category: str = "general"


class TipSubmitOut(BaseModel):
    """
    শুধু tracking_code ফেরত দেওয়া হয় -- টিপকারীকে এই কোড দিয়েই পরে follow-up
    করতে হবে, কোনো অন্য পরিচয়-প্রকাশক তথ্য (id, created_at ইত্যাদি) না।
    """
    anonymous_tracking_code: str


class TipStatusCheckOut(BaseModel):
    status: str
    category: str


class TipAdminOut(BaseModel):
    model_config = {"from_attributes": True}
    id: int
    anonymous_tracking_code: str
    message: str
    category: str
    status: str
    assigned_to: int | None = None
    created_at: datetime


class TipStatusUpdateIn(BaseModel):
    status: str
    assigned_to: int | None = None






class OfflineDownloadCreateIn(BaseModel):
    article_id: int | None = None
    podcast_episode_id: int | None = None


class OfflineDownloadOut(BaseModel):
    model_config = {"from_attributes": True}
    id: int
    article_id: int | None = None
    podcast_episode_id: int | None = None
    expires_at: datetime | None = None
    created_at: datetime

class WebhookUpdate(BaseModel):
    name: str | None = None
    target_url: str | None = None
    event_type: str | None = None
    is_active: bool | None = None
