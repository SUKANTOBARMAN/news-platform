"""Module 19 — Revenue Analytics & Attribution schema"""
from datetime import date, datetime

from pydantic import BaseModel


class RevenueAttributionOut(BaseModel):
    model_config = {"from_attributes": True}
    id: int
    subscription_id: int
    attribution_source: str
    source_article_id: int | None = None
    attributed_revenue: float
    created_at: datetime


class TopArticleRevenueOut(BaseModel):
    article_id: int
    headline: str
    conversions: int
    total_revenue: float


class SnapshotOut(BaseModel):
    model_config = {"from_attributes": True}
    id: int
    article_id: int
    snapshot_date: date
    total_views: int
    unique_views: int
    subscriptions_attributed: int
    ad_revenue_earned: float