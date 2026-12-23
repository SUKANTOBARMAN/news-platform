"""
Module 5 — Taxonomy & Discovery (পাবলিক রিড)
Role: public (লগইন ছাড়াই অ্যাক্সেসযোগ্য)
"""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_db
from app.models.taxonomy import Category, Tag, Topic
from app.schemas.taxonomy import CategoryOut, TagOut, TopicOut

router = APIRouter()


@router.get("/categories", response_model=list[CategoryOut])
def list_categories(
    top_level_only: bool = False,
    db: Session = Depends(get_db),
):
    """
    top_level_only=true দিলে শুধু root ক্যাটাগরি (parent_id NULL) দেখাবে --
    নেভিগেশন মেনু বানাতে উপকারী।
    """
    stmt = select(Category).order_by(Category.sort_order)
    if top_level_only:
        stmt = stmt.where(Category.parent_id.is_(None))
    return list(db.scalars(stmt))


@router.get("/categories/{slug}", response_model=CategoryOut)
def get_category(slug: str, db: Session = Depends(get_db)):
    category = db.scalar(select(Category).where(Category.slug == slug))
    if not category:
        raise HTTPException(status_code=404, detail="ক্যাটাগরি পাওয়া যায়নি")
    return category


@router.get("/categories/{slug}/subtree", response_model=list[CategoryOut])
def get_category_subtree(slug: str, db: Session = Depends(get_db)):
    """
    এই ক্যাটাগরি ও তার সব সাব-ক্যাটাগরি (যেকোনো গভীরতা) একসাথে দেখায় --
    materialized_path দিয়ে এক LIKE কুয়েরিতেই পুরো সাব-ট্রি পাওয়া যায়
    (দেখো Query নোট, অধ্যায় ৫ — Materialized Path)।
    """
    category = db.scalar(select(Category).where(Category.slug == slug))
    if not category:
        raise HTTPException(status_code=404, detail="ক্যাটাগরি পাওয়া যায়নি")

    stmt = select(Category).where(
        Category.materialized_path.like(f"{category.materialized_path}%")
    )
    return list(db.scalars(stmt))


@router.get("/tags", response_model=list[TagOut])
def list_tags(db: Session = Depends(get_db)):
    return list(db.scalars(select(Tag).order_by(Tag.article_count.desc())))


@router.get("/tags/{slug}", response_model=TagOut)
def get_tag(slug: str, db: Session = Depends(get_db)):
    tag = db.scalar(select(Tag).where(Tag.slug == slug))
    if not tag:
        raise HTTPException(status_code=404, detail="ট্যাগ পাওয়া যায়নি")
    return tag


@router.get("/topics", response_model=list[TopicOut])
def list_topics(trending_only: bool = False, db: Session = Depends(get_db)):
    stmt = select(Topic).where(Topic.is_active == True)  # noqa: E712
    if trending_only:
        stmt = stmt.where(Topic.is_trending == True)  # noqa: E712
    return list(db.scalars(stmt))


@router.get("/topics/{slug}", response_model=TopicOut)
def get_topic(slug: str, db: Session = Depends(get_db)):
    topic = db.scalar(select(Topic).where(Topic.slug == slug))
    if not topic:
        raise HTTPException(status_code=404, detail="টপিক পাওয়া যায়নি")
    return topic