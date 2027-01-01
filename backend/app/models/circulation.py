"""
Module 14 — Offline Circulation & Freelancers (মূল অংশ)
টেবিল: freelancer_contracts, freelancer_invoices, invoice_items

নোট — সরলীকরণ: Epaper, PrintEdition, Agency, Hawker, PaperAllocation/Return
আপাতত বাদ দেওয়া হয়েছে (অফলাইন প্রিন্ট ডিস্ট্রিবিউশন অংশ) -- এই প্রথম পাসে
শুধু ফ্রিল্যান্সার পেমেন্ট সিস্টেম করা হয়েছে, যেটা ডিজিটাল-ফার্স্ট প্ল্যাটফর্মে
বেশি গুরুত্বপূর্ণ।
"""
from datetime import date, datetime

from sqlalchemy import Date, ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, TimestampMixin


class FreelancerContract(Base, TimestampMixin):
    """ফ্রিল্যান্স সাংবাদিকদের চুক্তি ও পেমেন্ট রেট।"""

    __tablename__ = "freelancer_contracts"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    payment_type: Mapped[str] = mapped_column(String(20))
    # per_word, per_article, per_photo, per_video, monthly_retainer
    rate_amount: Mapped[float] = mapped_column()
    currency: Mapped[str] = mapped_column(String(3), default="BDT")
    is_active: Mapped[bool] = mapped_column(default=True)


class FreelancerInvoice(Base, TimestampMixin):
    """মাসিক/পর্যায়ক্রমিক ইনভয়েস।"""

    __tablename__ = "freelancer_invoices"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    invoice_number: Mapped[str] = mapped_column(String(50), unique=True)
    period_start: Mapped[date] = mapped_column(Date)
    period_end: Mapped[date] = mapped_column(Date)
    total_amount: Mapped[float] = mapped_column(default=0.0)
    status: Mapped[str] = mapped_column(String(20), default="draft")
    # draft, submitted, approved, paid

    items: Mapped[list["InvoiceItem"]] = relationship(
        back_populates="invoice", cascade="all, delete-orphan"
    )


class InvoiceItem(Base):
    """ইনভয়েসের লাইন-আইটেম -- amount = quantity × rate।"""

    __tablename__ = "invoice_items"

    id: Mapped[int] = mapped_column(primary_key=True)
    invoice_id: Mapped[int] = mapped_column(ForeignKey("freelancer_invoices.id"))
    description: Mapped[str] = mapped_column(String(500))
    quantity: Mapped[float] = mapped_column(default=1.0)
    unit: Mapped[str] = mapped_column(String(50), default="article")
    rate: Mapped[float] = mapped_column()
    amount: Mapped[float] = mapped_column()

    invoice: Mapped["FreelancerInvoice"] = relationship(back_populates="items")