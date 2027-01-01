"""Module 17 — A/B Testing & Feature Flags schema"""
from pydantic import BaseModel


class FeatureFlagCreate(BaseModel):
    name: str
    description: str | None = None
    is_enabled: bool = False
    rollout_percentage: int = 0


class FeatureFlagUpdate(BaseModel):
    description: str | None = None
    is_enabled: bool | None = None
    rollout_percentage: int | None = None


class FeatureFlagOut(BaseModel):
    model_config = {"from_attributes": True}
    id: int
    name: str
    description: str | None = None
    is_enabled: bool
    rollout_percentage: int