"""Module 6 — Core Editorial Engine schema"""
from datetime import datetime

from pydantic import BaseModel


class ArticleBlockCreate(BaseModel):
    block_type: str
    content: dict
    sort_order: int = 0
    is_visible: bool = True


class ArticleBlockOut(BaseModel):
    model_config = {"from_attributes": True}
    id: int
    block_type: str
    content: dict
    sort_order: int
    is_visible: bool


class ArticleAuthorAssignIn(BaseModel):
    user_id: int
    contribution_type: str = "author"
    is_primary: bool = False
    byline_override: str | None = None


class ArticleAuthorOut(BaseModel):
    model_config = {"from_attributes": True}
    id: int
    user_id: int
    contribution_type: str
    is_primary: bool
    byline_override: str | None = None


class ArticleCreate(BaseModel):
    headline: str
    sub_headline: str | None = None
    slug: str
    kicker: str | None = None
    primary_category_id: int
    locale: str = "bn"
    is_paywalled: bool = False
    is_premium: bool = False
    is_breaking: bool = False
    is_developing_story: bool = False
    seo_title: str | None = None
    seo_description: str | None = None
    excerpt: str | None = None
    location: str | None = None
    custom_byline: str | None = None
    institution_id: int | None = None
    desk_id: int | None = None
    featured_image_id: int | None = None
    featured_image_caption: str | None = None
    featured_image_credit: str | None = None
    division_id: int | None = None
    district_id: int | None = None
    upazila_id: int | None = None
    columnist_id: int | None = None
    is_good_news: bool = False


class ArticleUpdate(BaseModel):
    slug: str | None = None
    featured_image_id: int | None = None
    featured_image_caption: str | None = None
    featured_image_credit: str | None = None
    headline: str | None = None
    sub_headline: str | None = None
    kicker: str | None = None
    is_paywalled: bool | None = None
    is_premium: bool | None = None
    is_breaking: bool | None = None
    is_developing_story: bool | None = None
    seo_title: str | None = None
    seo_description: str | None = None
    excerpt: str | None = None
    location: str | None = None
    custom_byline: str | None = None
    primary_category_id: int | None = None
    rich_content: dict | None = None
    # কনটেন্ট বদলানোর সময় ক্লায়েন্ট যে সংস্করণ দেখেছে — না মিললে ৪০৯ (না দিলে চেক হয় না)
    expected_version: int | None = None
    assigned_editor_id: int | None = None
    desk_id: int | None = None
    homepage_position: str | None = None
    institution_id: int | None = None
    division_id: int | None = None
    district_id: int | None = None
    upazila_id: int | None = None
    columnist_id: int | None = None
    is_good_news: bool | None = None


class TrailStep(BaseModel):
    key: str
    label: str
    state: str  # done | current | todo


class ArticleListOut(BaseModel):
    model_config = {"from_attributes": True}
    id: int
    headline: str
    sub_headline: str | None = None
    slug: str
    kicker: str | None = None
    excerpt: str | None = None
    location: str | None = None
    custom_byline: str | None = None
    status: str
    primary_category_id: int
    is_breaking: bool
    view_count: int
    published_at: datetime | None = None
    assigned_editor_id: int | None = None
    homepage_position: str | None = None
    division_id: int | None = None
    district_id: int | None = None
    upazila_id: int | None = None
    columnist_id: int | None = None
    is_good_news: bool = False
    featured_image_url: str | None = None
    featured_image_alt: str | None = None
    institution_id: int | None = None
    institution_name: str | None = None
    institution_slug: str | None = None
    scheduled_at: datetime | None = None
    # ডেস্ক ও "বল কার কোর্টে"
    desk_id: int | None = None
    desk_name: str | None = None
    holder_id: int | None = None
    holder_name: str | None = None
    holder_role: str | None = None
    holder_since: datetime | None = None
    overdue: bool = False
    # চলমান A/B পরীক্ষা থাকলে: {id, variants:[{key,text}]} — ক্লায়েন্ট নিজে একটি বিকল্প বাছে
    headline_test: dict | None = None
    returned_note: str | None = None
    trail: list[TrailStep] = []


class ArticleOut(ArticleListOut):
    model_config = {"from_attributes": True}
    comment_count: int
    created_by: int
    created_at: datetime
    blocks: list[ArticleBlockOut] = []
    authors: list[ArticleAuthorOut] = []
    rich_content: dict | None = None
    rich_content_version: int = 0
    word_count: int | None = None
    reading_time_minutes: int | None = None
    featured_image_url: str | None = None
    featured_image_alt: str | None = None
    featured_image_caption: str | None = None
    featured_image_focal_x: float | None = None
    featured_image_focal_y: float | None = None
    featured_image_credit: str | None = None
    featured_image_id: int | None = None
    featured_image_variants: dict[str, str] | None = None
    featured_image_width: int | None = None
    featured_image_height: int | None = None
    is_locked: bool = False
    locked_reason: str | None = None
    remaining_free: int | None = None



class TagAssignIn(BaseModel):
    tag_ids: list[int]


class BlockReorderIn(BaseModel):
    block_ids_in_order: list[int]  



class TranslationLinkIn(BaseModel):
    translated_article_id: int
    locale: str
    is_ai_translated: bool = False


class TranslationOut(BaseModel):
    model_config = {"from_attributes": True}
    id: int
    translated_article_id: int
    locale: str
    is_ai_translated: bool


class EmbargoCreateIn(BaseModel):
    embargo_until: datetime
    reason: str | None = None


class EmbargoOut(BaseModel):
    model_config = {"from_attributes": True}
    id: int
    article_id: int
    embargo_until: datetime
    reason: str | None = None
    lifted_at: datetime | None = None

class ScheduleIn(BaseModel):
    scheduled_at: datetime

class RelatedArticleAddIn(BaseModel):
    related_article_id: int
    sort_order: int = 0


class RelatedArticleOut(BaseModel):
    model_config = {"from_attributes": True}
    id: int
    related_article_id: int
    sort_order: int

class RevisionCreateIn(BaseModel):
    revision_reason: str | None = None


class RevisionListOut(BaseModel):
    model_config = {"from_attributes": True}
    id: int
    snapshot_headline: str
    revision_reason: str | None = None
    revision_type: str
    editor_id: int
    created_at: datetime


class RevisionDetailOut(RevisionListOut):
    diff_data: dict  # {"rich_content": {...}, "headline": "...", "sub_headline": "..."}
    
class EditorialCommentCreateIn(BaseModel):
    comment_key: str
    body: str


class EditorialCommentOut(BaseModel):
    model_config = {"from_attributes": True}
    id: int
    comment_key: str
    author_id: int
    author_name: str | None = None
    body: str
    is_resolved: bool
    created_at: datetime

class ArticleBlockUpdate(BaseModel):
    block_type: str | None = None
    content: dict | None = None
    sort_order: int | None = None
    is_visible: bool | None = None


class StatusHistoryOut(BaseModel):
    model_config = {"from_attributes": True}
    id: int
    article_id: int
    from_status: str | None = None
    to_status: str
    changed_by: int | None = None
    changed_by_name: str | None = None
    note: str | None = None
    created_at: datetime


class NoteIn(BaseModel):
    note: str | None = None
