"""Module 15 — Integrity, Syndication & Events schema"""
from datetime import datetime

from pydantic import BaseModel


class FactCheckCreate(BaseModel):
    claim: str
    claimant: str | None = None
    rating: str
    review_body: str
    article_id: int | None = None


class FactCheckOut(BaseModel):
    model_config = {"from_attributes": True}
    id: int
    claim: str
    claimant: str | None = None
    rating: str
    review_body: str
    reviewer_id: int
    published_at: datetime | None = None


class CorrectionCreate(BaseModel):
    editor_note: str | None = None
    original_text: str | None = None
    corrected_text: str | None = None
    correction_type: str = "correction"
    is_significant: bool = False


class CorrectionOut(BaseModel):
    model_config = {"from_attributes": True}
    id: int
    article_id: int
    editor_note: str | None = None
    correction_type: str
    is_significant: bool
    corrected_by: int
    published_at: datetime


class TicketTierCreate(BaseModel):
    tier_name: str
    price: float = 0.0
    quantity_available: int


class TicketTierOut(BaseModel):
    model_config = {"from_attributes": True}
    id: int
    tier_name: str
    price: float
    quantity_available: int
    quantity_sold: int


class EventCreate(BaseModel):
    title: str
    slug: str
    start_time: datetime
    end_time: datetime
    venue_name: str | None = None
    is_virtual: bool = False


class EventOut(BaseModel):
    model_config = {"from_attributes": True}
    id: int
    title: str
    slug: str
    organizer_id: int
    start_time: datetime
    end_time: datetime
    venue_name: str | None = None
    is_virtual: bool
    is_active: bool
    cover_image_url: str | None = None
    ticket_tiers: list[TicketTierOut] = []


class BuyTicketIn(BaseModel):
    ticket_tier_id: int
    attendee_name: str
    attendee_email: str


class EventAttendeeOut(BaseModel):
    model_config = {"from_attributes": True}
    id: int
    ticket_number: str
    attendee_name: str
    attendee_email: str
    is_checked_in: bool

class SocialAccountCreate(BaseModel):
    platform: str
    account_handle: str
    access_token: str


class SocialAccountOut(BaseModel):
    model_config = {"from_attributes": True}
    id: int
    platform: str
    account_handle: str
    is_active: bool
    # access_token ইচ্ছাকৃতভাবে বাদ -- sensitive token কখনো response-এ ফেরত পাঠানো উচিত না


class SocialPostCreate(BaseModel):
    social_account_id: int
    custom_text: str | None = None


class SocialPostOut(BaseModel):
    model_config = {"from_attributes": True}
    id: int
    article_id: int
    social_account_id: int
    custom_text: str | None = None
    status: str
    external_post_id: str | None = None
    posted_at: datetime | None = None
    engagement_data: dict | None = None


class WireSourceCreate(BaseModel):
    name: str
    source_type: str
    api_endpoint: str | None = None


class WireSourceOut(BaseModel):
    model_config = {"from_attributes": True}
    id: int
    name: str
    source_type: str
    api_endpoint: str | None = None
    is_active: bool


class WireIngestSimulateIn(BaseModel):
    """ডেভ-টেস্টিং-এর জন্য -- বাস্তবে একটা external webhook/poller এই ডেটা পাঠাবে।"""
    external_id: str
    headline: str
    body: str
    byline: str | None = None


class WireIngestionOut(BaseModel):
    model_config = {"from_attributes": True}
    id: int
    wire_source_id: int
    external_id: str
    raw_content: dict
    status: str
    mapped_article_id: int | None = None
    created_at: datetime


class WireMapIn(BaseModel):
    article_id: int


class SyndicationPartnerCreate(BaseModel):
    partner_name: str
    content_delay_hours: int = 0
    revenue_share_percentage: float = 0.0


class SyndicationPartnerOut(BaseModel):
    model_config = {"from_attributes": True}
    id: int
    partner_name: str
    api_key: str
    content_delay_hours: int
    revenue_share_percentage: float
    is_active: bool


class SyndicatedArticleOut(BaseModel):
    model_config = {"from_attributes": True}
    id: int
    article_id: int
    partner_id: int
    status: str
    synced_at: datetime | None = None

class EventUpdate(BaseModel):
    title: str | None = None
    slug: str | None = None
    start_time: datetime | None = None
    end_time: datetime | None = None
    venue_name: str | None = None
    is_virtual: bool | None = None
    is_active: bool | None = None


class TicketTierUpdate(BaseModel):
    tier_name: str | None = None
    price: float | None = None
    quantity_available: int | None = None


class FactCheckUpdate(BaseModel):
    article_id: int | None = None
    claim: str | None = None
    claimant: str | None = None
    rating: str | None = None
    review_body: str | None = None


class CorrectionUpdate(BaseModel):
    editor_note: str | None = None
    original_text: str | None = None
    corrected_text: str | None = None
    correction_type: str | None = None
    is_significant: bool | None = None


class SocialAccountUpdate(BaseModel):
    account_handle: str | None = None
    access_token: str | None = None
    is_active: bool | None = None


class SocialPostUpdate(BaseModel):
    custom_text: str | None = None
    social_account_id: int | None = None


class WireSourceUpdate(BaseModel):
    name: str | None = None
    source_type: str | None = None
    api_endpoint: str | None = None
    is_active: bool | None = None


class SyndicationPartnerUpdate(BaseModel):
    partner_name: str | None = None
    content_delay_hours: int | None = None
    revenue_share_percentage: float | None = None
    is_active: bool | None = None
