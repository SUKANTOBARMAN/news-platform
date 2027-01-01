"""লাইভ A/B শিরোনাম পরীক্ষা: পরীক্ষা + প্রতি-বিকল্পের গণনা।"""
from datetime import datetime

from sqlalchemy import JSON, ForeignKey, Integer, String
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base


class HeadlineExperiment(Base):
    __tablename__ = "headline_experiments"

    id: Mapped[int] = mapped_column(primary_key=True)
    article_id: Mapped[int] = mapped_column(ForeignKey("articles.id", ondelete="CASCADE"), index=True)
    variants: Mapped[list] = mapped_column(JSON)  # [{key:"A", text:"..."}] — A = শুরুর মূল শিরোনাম
    status: Mapped[str] = mapped_column(String(15), default="running", index=True)  # running/finished
    min_impressions: Mapped[int] = mapped_column(Integer, default=500)  # প্রতি বিকল্পে ন্যূনতম দেখা
    started_by: Mapped[int | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    started_at: Mapped[datetime] = mapped_column(default=datetime.utcnow)
    ended_at: Mapped[datetime | None] = mapped_column(nullable=True)
    winner_key: Mapped[str | None] = mapped_column(String(2), nullable=True)


class HeadlineExperimentStat(Base):
    __tablename__ = "headline_experiment_stats"

    experiment_id: Mapped[int] = mapped_column(ForeignKey("headline_experiments.id", ondelete="CASCADE"), primary_key=True)
    variant_key: Mapped[str] = mapped_column(String(2), primary_key=True)
    impressions: Mapped[int] = mapped_column(Integer, default=0)
    clicks: Mapped[int] = mapped_column(Integer, default=0)
