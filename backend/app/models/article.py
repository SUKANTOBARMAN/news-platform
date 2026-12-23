"""
Module 6 — Core Editorial Engine (মূল অংশ)
টেবিল: articles, article_blocks, article_revisions, editorial_locks

নোট — সরলীকরণ (প্রথম পাসে বাদ দেওয়া হয়েছে, পরে যোগ করা যাবে):
  article_translations, content_embargos (Module 6-এর বাকি অংশ),
  ArticleCategory/ArticleTopic/ArticleRelated (Module 7 -- আপাতত articles.primary_category_id
  দিয়ে একটামাত্র ক্যাটাগরি সাপোর্ট করা হচ্ছে, multi-category pivot পরে যোগ হবে)।
"""
from datetime import datetime

from sqlalchemy import JSON, ForeignKey, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, TimestampMixin
from sqlalchemy import Index
from app.models.taxonomy import Category, Tag

from sqlalchemy import Column, Table

article_tags = Table(
    "article_tags",
    Base.metadata,
    Column("article_id", ForeignKey("articles.id"), primary_key=True),
    Column("tag_id", ForeignKey("tags.id"), primary_key=True),
)


class Article(Base, TimestampMixin):
    __tablename__ = "articles"
    __table_args__ = (
        Index("idx_articles_fulltext", "headline", "sub_headline", mysql_prefix="FULLTEXT"),
        Index("ix_articles_status_scheduled_at", "status", "scheduled_at"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    headline: Mapped[str] = mapped_column(String(500))
    sub_headline: Mapped[str | None] = mapped_column(String(500), nullable=True)
    slug: Mapped[str] = mapped_column(String(500), unique=True, index=True)
    kicker: Mapped[str | None] = mapped_column(String(255), nullable=True)
    excerpt: Mapped[str | None] = mapped_column(Text, nullable=True)
    location: Mapped[str | None] = mapped_column(String(255), nullable=True)
    custom_byline: Mapped[str | None] = mapped_column(String(255), nullable=True)
    rich_content: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    primary_category_id: Mapped[int] = mapped_column(ForeignKey("categories.id"))
    status: Mapped[str] = mapped_column(String(20), default="draft", index=True)
    locale: Mapped[str] = mapped_column(String(10), default="bn")
    is_paywalled: Mapped[bool] = mapped_column(default=False)
    is_premium: Mapped[bool] = mapped_column(default=False)
    is_developing_story: Mapped[bool] = mapped_column(default=False)
    is_breaking: Mapped[bool] = mapped_column(default=False)
    reading_time_minutes: Mapped[int | None] = mapped_column(nullable=True)
    word_count: Mapped[int | None] = mapped_column(nullable=True)
    seo_title: Mapped[str | None] = mapped_column(String(255), nullable=True)
    seo_description: Mapped[str | None] = mapped_column(String(300), nullable=True)
    view_count: Mapped[int] = mapped_column(default=0)
    comment_count: Mapped[int] = mapped_column(default=0)
    published_at: Mapped[datetime | None] = mapped_column(nullable=True)
    scheduled_at: Mapped[datetime | None] = mapped_column(nullable=True)
    assigned_editor_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    homepage_position: Mapped[str | None] = mapped_column(String(20), nullable=True)
    institution_id: Mapped[int | None] = mapped_column(ForeignKey("institutions.id"), nullable=True)
    # lead, breaking_ticker, scroll_bar, popup_notification -- হোমপেজে কোথায় দেখাবে
    created_by: Mapped[int] = mapped_column(ForeignKey("users.id"))

    category: Mapped["Category"] = relationship()
    blocks: Mapped[list["ArticleBlock"]] = relationship(
        back_populates="article", order_by="ArticleBlock.sort_order", cascade="all, delete-orphan"
    )
    revisions: Mapped[list["ArticleRevision"]] = relationship(
        back_populates="article", cascade="all, delete-orphan"
    )
    tags: Mapped[list["Tag"]] = relationship(secondary=article_tags)
    authors: Mapped[list["ArticleAuthor"]] = relationship(
        back_populates="article", cascade="all, delete-orphan"
    )


class ArticleBlock(Base, TimestampMixin):
    __tablename__ = "article_blocks"

    id: Mapped[int] = mapped_column(primary_key=True)
    article_id: Mapped[int] = mapped_column(ForeignKey("articles.id"))
    block_type: Mapped[str] = mapped_column(String(50))
    content: Mapped[dict] = mapped_column(JSON)
    sort_order: Mapped[int] = mapped_column(default=0)
    is_visible: Mapped[bool] = mapped_column(default=True)

    article: Mapped["Article"] = relationship(back_populates="blocks")


class ArticleRevision(Base):
    __tablename__ = "article_revisions"

    id: Mapped[int] = mapped_column(primary_key=True)
    article_id: Mapped[int] = mapped_column(ForeignKey("articles.id"))
    editor_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    diff_data: Mapped[dict] = mapped_column(JSON)
    snapshot_headline: Mapped[str] = mapped_column(String(500))
    revision_reason: Mapped[str | None] = mapped_column(String(500), nullable=True)
    revision_type: Mapped[str] = mapped_column(String(20), default="edit")
    created_at: Mapped[datetime] = mapped_column()

    article: Mapped["Article"] = relationship(back_populates="revisions")


class EditorialLock(Base, TimestampMixin):
    __tablename__ = "editorial_locks"

    id: Mapped[int] = mapped_column(primary_key=True)
    article_id: Mapped[int] = mapped_column(ForeignKey("articles.id"), unique=True)
    locked_by_user_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    expires_at: Mapped[datetime] = mapped_column()


class ArticleAuthor(Base):
    __tablename__ = "article_author"

    id: Mapped[int] = mapped_column(primary_key=True)
    article_id: Mapped[int] = mapped_column(ForeignKey("articles.id"))
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    contribution_type: Mapped[str] = mapped_column(String(30), default="author")
    is_primary: Mapped[bool] = mapped_column(default=False)
    byline_override: Mapped[str | None] = mapped_column(String(255), nullable=True)

    article: Mapped["Article"] = relationship(back_populates="authors") 

class ArticleRelated(Base):
    """
    Module 7 — ম্যানুয়ালি নির্বাচিত সম্পর্কিত আর্টিকেল (শুধু sort_order দরকার,
    timestamp লাগে না)।
    """

    __tablename__ = "article_related"
    __table_args__ = (UniqueConstraint("article_id", "related_article_id", name="uq_article_related"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    article_id: Mapped[int] = mapped_column(ForeignKey("articles.id"))
    related_article_id: Mapped[int] = mapped_column(ForeignKey("articles.id"))
    sort_order: Mapped[int] = mapped_column(default=0)

class ArticleTranslation(Base):
    """একই কনটেন্টের বিভিন্ন ভাষার ভার্সন লিংক করে (শুধু created_at দরকার)।"""

    __tablename__ = "article_translations"

    id: Mapped[int] = mapped_column(primary_key=True)
    source_article_id: Mapped[int] = mapped_column(ForeignKey("articles.id"))
    translated_article_id: Mapped[int] = mapped_column(ForeignKey("articles.id"))
    locale: Mapped[str] = mapped_column(String(10))
    translator_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    is_ai_translated: Mapped[bool] = mapped_column(default=False)


class ContentEmbargo(Base):
    """নির্দিষ্ট সময়ের আগে পাবলিশ হওয়া আটকানোর সিস্টেম (শুধু created_at দরকার)।"""

    __tablename__ = "content_embargos"

    id: Mapped[int] = mapped_column(primary_key=True)
    article_id: Mapped[int] = mapped_column(ForeignKey("articles.id"))
    embargo_until: Mapped[datetime] = mapped_column()
    reason: Mapped[str | None] = mapped_column(String(500), nullable=True)
    created_by: Mapped[int] = mapped_column(ForeignKey("users.id"))
    lifted_at: Mapped[datetime | None] = mapped_column(nullable=True)


class ArticleEditorialComment(Base):
    """
    ইনলাইন এডিটোরিয়াল নোট -- Tiptap-এ একটা 'editorialComment' mark
    নির্দিষ্ট টেক্সট রেঞ্জে বসানো হয় (comment_key attribute সহ), আর এই
    টেবিলে সেই একই comment_key দিয়ে থ্রেডের বার্তাগুলো সংরক্ষিত হয় --
    রিচ কনটেন্টের ভেতরের মার্ক ও এই টেবিলের রো দুটো comment_key দিয়ে
    সংযুক্ত (শুধু created_at দরকার)।
    """

    __tablename__ = "article_editorial_comments"

    id: Mapped[int] = mapped_column(primary_key=True)
    article_id: Mapped[int] = mapped_column(ForeignKey("articles.id"))
    comment_key: Mapped[str] = mapped_column(String(64), index=True)
    author_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    body: Mapped[str] = mapped_column(Text)
    is_resolved: Mapped[bool] = mapped_column(default=False)
    created_at: Mapped[datetime] = mapped_column()