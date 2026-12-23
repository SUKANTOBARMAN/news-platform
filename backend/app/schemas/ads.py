"""Module 13 — Ads, Commerce & Classifieds schema"""
from datetime import date, datetime

from pydantic import BaseModel


class AdZoneCreate(BaseModel):
    zone_name: str
    slug: str
    width: int | None = None
    height: int | None = None


class AdZoneOut(BaseModel):
    model_config = {"from_attributes": True}
    id: int
    zone_name: str
    slug: str
    width: int | None = None
    height: int | None = None
    is_active: bool


class AdCampaignCreate(BaseModel):
    title: str
    client_name: str
    ad_zone_id: int
    target_url: str
    start_date: date
    end_date: date
    total_budget: float | None = None


class AdCampaignOut(BaseModel):
    model_config = {"from_attributes": True}
    id: int
    title: str
    client_name: str
    ad_zone_id: int
    target_url: str
    start_date: date
    end_date: date
    total_budget: float | None = None
    spent_amount: float
    is_active: bool


class ClassifiedCategoryCreate(BaseModel):
    name: str
    slug: str
    parent_id: int | None = None


class ClassifiedCategoryOut(BaseModel):
    model_config = {"from_attributes": True}
    id: int
    name: str
    slug: str
    parent_id: int | None = None


class ClassifiedAdCreate(BaseModel):
    category_id: int
    title: str
    description: str
    price: float | None = None
    location: str | None = None
    contact_info: dict


class ClassifiedAdOut(BaseModel):
    model_config = {"from_attributes": True}
    id: int
    user_id: int
    category_id: int
    title: str
    description: str
    price: float | None = None
    location: str | None = None
    status: str
    views_count: int
    created_at: datetime