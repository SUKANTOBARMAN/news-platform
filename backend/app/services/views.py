"""ভিউ-কাউন্ট ব্যাচিং (ধাপ ৫) — প্রতি পাঠে DB লেখা নয়।

Redis থাকলে: HINCRBY `views:pending`; প্রতি ~VIEW_FLUSH_SECONDS-এ flush_views() এক ধাক্কায় DB-তে যোগ করে।
Redis না থাকলে: আগের মতো সরাসরি অ্যাটমিক UPDATE (ভিউ হারায় না)।
"""
import logging

from sqlalchemy import update
from sqlalchemy.orm import Session

from app.core import cache
from app.models.article import Article

log = logging.getLogger("views")
PENDING = "views:pending"
FLUSHING = "views:flushing"


def record_view(db: Session, article_id: int) -> None:
    b = cache.backend()
    if isinstance(b, cache.RedisBackend):
        try:
            b.r.hincrby(PENDING, str(article_id), 1)
            return
        except Exception:
            log.exception("Redis-এ ভিউ জমা যায়নি — সরাসরি DB-তে")
    db.execute(update(Article).where(Article.id == article_id).values(view_count=Article.view_count + 1))


def flush_views(db: Session) -> int:
    """জমা ভিউ DB-তে তোলে; কয়টা আর্টিকেল আপডেট হলো ফেরত দেয়। একাধিক ওয়ার্কারে নিরাপদ (RENAME অ্যাটমিক)।"""
    b = cache.backend()
    if not isinstance(b, cache.RedisBackend):
        return 0
    r = b.r
    try:
        # আগের ব্যর্থ ফ্লাশের অবশিষ্ট থাকলে সেটাই আগে (ভিউ হারায় না)
        if not r.exists(FLUSHING):
            if not r.exists(PENDING):
                return 0
            r.rename(PENDING, FLUSHING)
        data = r.hgetall(FLUSHING)
    except Exception:
        log.exception("ভিউ ফ্লাশ ব্যর্থ")
        return 0
    n = 0
    for raw_id, raw_n in data.items():
        aid, cnt = int(raw_id), int(raw_n)
        db.execute(update(Article).where(Article.id == aid).values(view_count=Article.view_count + cnt))
        n += 1
    db.commit()
    r.delete(FLUSHING)  # commit-এর পরেই; আগে ক্র্যাশ করলে পরের ফ্লাশে আবার (সর্বোচ্চ একবার বেশি-গোনা)
    return n
