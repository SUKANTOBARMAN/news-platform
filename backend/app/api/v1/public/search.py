"""
Cross-cutting Search (System Design Section 9 — MySQL FULLTEXT ব্যবহার করা
হচ্ছে; Meilisearch ইন্টিগ্রেশন এখনো এই স্ক্যাফোল্ডে যোগ করা হয়নি, পরে যোগ করা যাবে)
Role: public

নোট: SQLite (টেস্ট এনভায়রনমেন্টে ব্যবহৃত) MATCH/AGAINST বা FULLTEXT ইনডেক্স
সাপোর্ট করে না -- তাই dialect চেক করে SQLite-এ LIKE fallback ব্যবহার করা হচ্ছে,
প্রোডাকশন MySQL-এ আসল FULLTEXT সার্চ চলে।
"""
from fastapi import APIRouter, Depends, Query
from sqlalchemy import or_, select, text
from sqlalchemy.orm import Session

from app.api.deps import get_db
from app.models.article import Article
from app.services.article_media import attach_featured_images
from app.schemas.article import ArticleListOut
from app.api.v1.public.articles import _attach_institutions

router = APIRouter()


@router.get("/", response_model=list[ArticleListOut])
def search_articles(q: str, skip: int = Query(0, ge=0), limit: int = Query(20, ge=1, le=100), db: Session = Depends(get_db)):
    if not q or len(q.strip()) < 2:
        return []

    if db.bind.dialect.name == "mysql":
        stmt = (
            select(Article)
            .where(
                Article.status == "published",
                text("MATCH(headline, sub_headline) AGAINST(:q IN NATURAL LANGUAGE MODE)"),
            )
            .params(q=q)
            .order_by(
                text("MATCH(headline, sub_headline) AGAINST(:q IN NATURAL LANGUAGE MODE) DESC")
            )
        )
    else:
        # SQLite fallback (টেস্ট/ডেভ) -- FULLTEXT নেই, তাই সাধারণ LIKE
        like_pattern = f"%{q}%"
        stmt = (
            select(Article)
            .where(
                Article.status == "published",
                or_(Article.headline.like(like_pattern), Article.sub_headline.like(like_pattern)),
            )
            .order_by(Article.published_at.desc())
        )

    stmt = stmt.offset(skip).limit(limit)
    articles = list(db.scalars(stmt))
    _attach_institutions(db, articles)
    attach_featured_images(db, articles)
    return articles
