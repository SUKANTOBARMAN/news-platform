"""
Module 17 — A/B Testing & Feature Flags
টেবিল: feature_flags (AbExperiment/AbExperimentAssignment পরে যোগ হবে)
"""
from sqlalchemy import String
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, TimestampMixin


class FeatureFlag(Base, TimestampMixin):
    """কোড ডিপ্লয় ছাড়াই ফিচার অন/অফ করার টগল।"""

    __tablename__ = "feature_flags"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(191), unique=True)
    description: Mapped[str | None] = mapped_column(String(500), nullable=True)
    is_enabled: Mapped[bool] = mapped_column(default=False)
    rollout_percentage: Mapped[int] = mapped_column(default=0)  # 0-100