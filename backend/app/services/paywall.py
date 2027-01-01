from dataclasses import dataclass
from datetime import datetime, timezone

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.analytics import ReadHistory
from app.models.article import Article, ArticleAuthor
from app.models.billing import UserEntitlement
from app.models.user import User

FREE_METER_LIMIT = 3        # লগইন করা ইউজারের জন্য মাসে ফ্রি আর্টিকেল (test_analytics.py অনুযায়ী ৩টি)
PREVIEW_NODES = 3           # লক হলে rich_content-এর প্রথম ক'টা ব্লক দেখাবে


@dataclass
class Access:
    locked: bool
    reason: str | None = None      # "login_required" | "subscribe_required"
    remaining_free: int | None = None


def _utcnow() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


def _month_start() -> datetime:
    now = _utcnow()
    return now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)


def _has_unlimited_entitlement(db: Session, user_id: int) -> bool:
    row = db.scalar(
        select(UserEntitlement.id).where(
            UserEntitlement.user_id == user_id,
            UserEntitlement.feature_code == "unlimited_articles",
            (UserEntitlement.expires_at.is_(None)) | (UserEntitlement.expires_at > _utcnow()),
        ).limit(1)
    )
    return row is not None


def evaluate_access(db: Session, article: Article, user: User | None) -> Access:
    # ফ্রি আর্টিকেল সবাই পুরোটা পড়তে পারবে
    if not (article.is_paywalled or article.is_premium):
        return Access(locked=False)

    # লগইন না থাকলে পেওয়াল/প্রিমিয়াম আর্টিকেল লক থাকবে
    if not user:
        return Access(locked=True, reason="login_required", remaining_free=0)

    # সম্পাদকীয় স্টাফ (রোল/পারমিশন থেকে) পুরোটা পড়তে পারবে — সাধারণ রিডার নয়
    if user.has_permission("articles.read_paywalled"):
        return Access(locked=False)

    # আর্টিকেলের নিজের লেখক পুরোটা পড়তে পারবে
    is_author = db.scalar(
        select(ArticleAuthor.id).where(
            ArticleAuthor.article_id == article.id,
            ArticleAuthor.user_id == user.id,
        ).limit(1)
    )
    if is_author:
        return Access(locked=False)

    # অ্যাক্টিভ সাবস্ক্রিপশন / এন্টাইটেলমেন্ট থাকলে পুরোটা পড়তে পারবে
    if _has_unlimited_entitlement(db, user.id):
        return Access(locked=False)

    # premium আর্টিকেলে সবসময় সাবস্ক্রিপশন লাগবে (ফ্রি মিটার প্রযোজ্য নয়)
    if article.is_premium:
        return Access(locked=True, reason="subscribe_required", remaining_free=0)

    # metered paywall: ReadHistory থেকে এই মাসে পড়া আলাদা পেওয়াল আর্টিকেলের সংখ্যা চেক
    already_read = db.scalar(
        select(ReadHistory.id).where(
            ReadHistory.user_id == user.id,
            ReadHistory.article_id == article.id,
            ReadHistory.read_at >= _month_start(),
        ).limit(1)
    )
    if already_read:
        reads_count = db.scalar(
            select(func.count(func.distinct(ReadHistory.article_id)))
            .join(Article, Article.id == ReadHistory.article_id)
            .where(
                ReadHistory.user_id == user.id,
                ReadHistory.read_at >= _month_start(),
                Article.is_paywalled.is_(True),
            )
        ) or 0
        return Access(locked=False, remaining_free=max(FREE_METER_LIMIT - reads_count, 0))

    reads_this_month = db.scalar(
        select(func.count(func.distinct(ReadHistory.article_id)))
        .join(Article, Article.id == ReadHistory.article_id)
        .where(
            ReadHistory.user_id == user.id,
            ReadHistory.read_at >= _month_start(),
            Article.is_paywalled.is_(True),
        )
    ) or 0

    if reads_this_month < FREE_METER_LIMIT:
        # এই পড়াটি যোগ হওয়ার পর বাকি থাকবে (FREE_METER_LIMIT - reads_this_month - 1)
        return Access(locked=False, remaining_free=max(FREE_METER_LIMIT - reads_this_month - 1, 0))

    return Access(locked=True, reason="subscribe_required", remaining_free=0)


def truncate_rich_content(doc: dict | None) -> dict | None:
    if not doc or not isinstance(doc.get("content"), list):
        return doc
    return {**doc, "content": doc["content"][:PREVIEW_NODES]}
