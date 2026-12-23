"""Module 8 — Monetization, Paywall & B2B schema"""
from datetime import datetime

from pydantic import BaseModel


class PlanCreate(BaseModel):
    name: str
    slug: str
    price: float
    currency: str = "BDT"
    billing_cycle: str = "monthly"
    trial_days: int = 0
    features: list[str] = []
    free_articles_per_month: int | None = None


class PlanOut(BaseModel):
    model_config = {"from_attributes": True}
    id: int
    name: str
    slug: str
    price: float
    currency: str
    billing_cycle: str
    trial_days: int
    features: list[str]
    free_articles_per_month: int | None = None


class SubscribeIn(BaseModel):
    plan_id: int
    source_article_id: int | None = None
    # যদি ইউজার একটা নির্দিষ্ট পেওয়াল-হিট আর্টিকেল থেকে সাবস্ক্রাইব করে, সেই
    # আর্টিকেলের id দিলে Module 19-এর RevenueAttribution রেকর্ড তৈরি হবে


class SubscriptionOut(BaseModel):
    model_config = {"from_attributes": True}
    id: int
    plan_id: int
    status: str
    starts_at: datetime
    ends_at: datetime
    cancelled_at: datetime | None = None
    plan: PlanOut


class TransactionOut(BaseModel):
    model_config = {"from_attributes": True}
    id: int
    amount: float
    currency: str
    transaction_ref: str
    payment_gateway: str
    status: str
    created_at: datetime


class EntitlementOut(BaseModel):
    model_config = {"from_attributes": True}
    feature_code: str
    expires_at: datetime | None = None

class PaywallRuleCreate(BaseModel):
    title: str
    condition_logic: dict = {}
    free_articles_override: int | None = None
    priority: int = 0


class PaywallRuleOut(BaseModel):
    model_config = {"from_attributes": True}
    id: int
    title: str
    condition_logic: dict
    free_articles_override: int | None = None
    priority: int
    is_active: bool


class SubscriptionEventOut(BaseModel):
    model_config = {"from_attributes": True}
    id: int
    event_type: str
    event_data: dict
    occurred_at: datetime


class InstitutionalDomainOut(BaseModel):
    model_config = {"from_attributes": True}
    id: int
    domain_name: str


class InstitutionCreate(BaseModel):
    organization_name: str
    plan_id: int
    seats_allowed: int = 100


class InstitutionOut(BaseModel):
    model_config = {"from_attributes": True}
    id: int
    organization_name: str
    plan_id: int
    seats_allowed: int
    is_active: bool
    domains: list[InstitutionalDomainOut] = []


class DomainAddIn(BaseModel):
    domain_name: str


class InstitutionalAccessCheckIn(BaseModel):
    email: str


class InstitutionalAccessCheckOut(BaseModel):
    has_access: bool
    organization_name: str | None = None


class IapOut(BaseModel):
    model_config = {"from_attributes": True}
    id: int
    plan_id: int
    platform: str
    original_transaction_id: str
    is_verified: bool

class IapVerifyIn(BaseModel):
    plan_id: int
    platform: str
    original_transaction_id: str
