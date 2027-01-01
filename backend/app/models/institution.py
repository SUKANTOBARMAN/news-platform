from sqlalchemy import ForeignKey, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, TimestampMixin


class InstitutionType(Base):
    """মূল ক্যাটাগরি — পাবলিক বিশ্ববিদ্যালয়, মেডিকেল কলেজ ইত্যাদি (প্রথম ড্রপডাউন)।"""

    __tablename__ = "institution_types"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(150))
    slug: Mapped[str] = mapped_column(String(150), unique=True, index=True)
    sort_order: Mapped[int] = mapped_column(default=0)

    institutions: Mapped[list["Institution"]] = relationship(back_populates="institution_type")


class Institution(Base, TimestampMixin):
    """নির্দিষ্ট প্রতিষ্ঠান (দ্বিতীয় ড্রপডাউন) — সবসময় একটা InstitutionType-এর অধীনে।"""

    __tablename__ = "institutions"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(255))
    slug: Mapped[str] = mapped_column(String(255), unique=True, index=True)
    institution_type_id: Mapped[int] = mapped_column(ForeignKey("institution_types.id"))
    district: Mapped[str | None] = mapped_column(String(100), nullable=True)
    is_active: Mapped[bool] = mapped_column(default=True)

    institution_type: Mapped["InstitutionType"] = relationship(back_populates="institutions")