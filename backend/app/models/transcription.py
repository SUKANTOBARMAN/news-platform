"""অডিও-থেকে-লেখা কাজ (transcription_jobs)।"""
from datetime import datetime

from sqlalchemy import JSON, ForeignKey, Float, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base


class TranscriptionJob(Base):
    __tablename__ = "transcription_jobs"

    id: Mapped[int] = mapped_column(primary_key=True)
    article_id: Mapped[int | None] = mapped_column(ForeignKey("articles.id", ondelete="SET NULL"), nullable=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    filename: Mapped[str] = mapped_column(String(255), default="")
    audio_path: Mapped[str | None] = mapped_column(String(500), nullable=True)  # মুছে গেলে None
    language: Mapped[str] = mapped_column(String(10), default="bn")
    status: Mapped[str] = mapped_column(String(20), default="queued", index=True)  # queued/processing/done/failed
    progress: Mapped[int] = mapped_column(Integer, default=0)
    duration_sec: Mapped[float | None] = mapped_column(Float, nullable=True)
    text: Mapped[str | None] = mapped_column(Text, nullable=True)
    segments: Mapped[list | None] = mapped_column(JSON, nullable=True)  # [{start,end,text}]
    error: Mapped[str | None] = mapped_column(String(500), nullable=True)
    created_at: Mapped[datetime] = mapped_column(default=datetime.utcnow)
    finished_at: Mapped[datetime | None] = mapped_column(nullable=True)
    audio_delete_after: Mapped[datetime | None] = mapped_column(nullable=True)
    delete_after: Mapped[datetime | None] = mapped_column(nullable=True)
