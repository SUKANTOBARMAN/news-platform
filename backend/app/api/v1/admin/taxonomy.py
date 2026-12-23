"""
Module 5 — Taxonomy & Discovery (অ্যাডমিন CRUD)
Role: admin (ক্যাটাগরি/ট্যাগ/টপিক তৈরি ও এডিট করা)

নোট: এই ফাইলটা README-এর মূল ম্যাপিং টেবিলে ছিল না (শুধু public/taxonomy.py
লেখা ছিল) -- কিন্তু ক্যাটাগরি তৈরি/এডিট করা কারো না কারো করতে হবে, তাই এখানে
অ্যাডমিন CRUD যোগ করা হলো। production-এ যাওয়ার আগে require_permission()
দিয়ে সুরক্ষিত করা উচিত।
"""
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_db
from app.models.taxonomy import Category, Tag, Topic
from app.schemas.taxonomy import (
    CategoryCreate,
    CategoryOut,
    CategoryUpdate,
    TagCreate,
    TagOut,
    TopicCreate,
    TopicOut,
    TopicUpdate,
)

router = APIRouter()


def _descendant_ids(db: Session, root_id: int) -> set[int]:
    seen, frontier = set(), {root_id}
    while frontier:
        rows = list(db.scalars(select(Category.id).where(Category.parent_id.in_(frontier))))
        frontier = set(rows) - seen
        seen |= frontier
    return seen


def _update_subtree_paths(db: Session, category: Category) -> None:
    """প্যারেন্ট বদলালে ক্যাটাগরি ও তার সব সাব-ক্যাটাগরির materialized_path আপডেট করে।"""
    children = list(db.scalars(select(Category).where(Category.parent_id == category.id)))
    for child in children:
        child.materialized_path = f"{category.materialized_path}{child.id}/"
        _update_subtree_paths(db, child)


# ── Category ──


@router.post("/categories", response_model=CategoryOut, status_code=status.HTTP_201_CREATED)
def create_category(payload: CategoryCreate, db: Session = Depends(get_db)):
    existing = db.scalar(select(Category).where(Category.slug == payload.slug))
    if existing:
        raise HTTPException(status_code=400, detail="এই slug দিয়ে ক্যাটাগরি আগে থেকেই আছে")

    parent = None
    if payload.parent_id:
        parent = db.scalar(select(Category).where(Category.id == payload.parent_id))
        if not parent:
            raise HTTPException(status_code=404, detail="প্যারেন্ট ক্যাটাগরি পাওয়া যায়নি")

    category = Category(**payload.model_dump())
    db.add(category)
    db.flush()  # id পাওয়ার জন্য flush করা হচ্ছে, materialized_path গণনার আগে

    # materialized_path গণনা (দেখো Query নোট, অধ্যায় ৫)
    if parent:
        category.materialized_path = f"{parent.materialized_path}{category.id}/"
    else:
        category.materialized_path = f"/{category.id}/"

    db.commit()
    db.refresh(category)
    return category


@router.patch("/categories/{category_id}", response_model=CategoryOut)
def update_category(category_id: int, payload: CategoryUpdate, db: Session = Depends(get_db)):
    category = db.scalar(select(Category).where(Category.id == category_id))
    if not category:
        raise HTTPException(status_code=404, detail="ক্যাটাগরি পাওয়া যায়নি")

    data = payload.model_dump(exclude_unset=True)

    if "parent_id" in data:
        new_parent_id = data["parent_id"]
        parent = None
        if new_parent_id is not None:
            if new_parent_id == category_id:
                raise HTTPException(status_code=400, detail="ক্যাটাগরি নিজের parent হতে পারে না")
            if new_parent_id in _descendant_ids(db, category_id):
                raise HTTPException(status_code=400, detail="সাব-ক্যাটাগরির নিচে বসানো যাবে না (লুপ হবে)")
            parent = db.scalar(select(Category).where(Category.id == new_parent_id))
            if not parent:
                raise HTTPException(status_code=400, detail="parent ক্যাটাগরি পাওয়া যায়নি")

        for field, value in data.items():
            setattr(category, field, value)

        category.materialized_path = (
            f"{parent.materialized_path}{category.id}/" if parent else f"/{category.id}/"
        )
        _update_subtree_paths(db, category)
    else:
        for field, value in data.items():
            setattr(category, field, value)

    db.commit()
    db.refresh(category)
    return category


@router.delete("/categories/{category_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_category(category_id: int, db: Session = Depends(get_db)):
    category = db.scalar(select(Category).where(Category.id == category_id))
    if not category:
        raise HTTPException(status_code=404, detail="ক্যাটাগরি পাওয়া যায়নি")

    has_children = db.scalar(select(Category).where(Category.parent_id == category_id))
    if has_children:
        raise HTTPException(
            status_code=400,
            detail="এই ক্যাটাগরির সাব-ক্যাটাগরি আছে, আগে সেগুলো সরাও বা move করো",
        )

    db.delete(category)
    db.commit()


# ── Tag ──


@router.post("/tags", response_model=TagOut, status_code=status.HTTP_201_CREATED)
def create_tag(payload: TagCreate, db: Session = Depends(get_db)):
    existing = db.scalar(select(Tag).where(Tag.slug == payload.slug))
    if existing:
        raise HTTPException(status_code=400, detail="এই slug দিয়ে ট্যাগ আগে থেকেই আছে")

    tag = Tag(**payload.model_dump())
    db.add(tag)
    db.commit()
    db.refresh(tag)
    return tag


@router.delete("/tags/{tag_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_tag(tag_id: int, db: Session = Depends(get_db)):
    tag = db.scalar(select(Tag).where(Tag.id == tag_id))
    if not tag:
        raise HTTPException(status_code=404, detail="ট্যাগ পাওয়া যায়নি")
    db.delete(tag)
    db.commit()


# ── Topic ──


@router.post("/topics", response_model=TopicOut, status_code=status.HTTP_201_CREATED)
def create_topic(payload: TopicCreate, db: Session = Depends(get_db)):
    existing = db.scalar(select(Topic).where(Topic.slug == payload.slug))
    if existing:
        raise HTTPException(status_code=400, detail="এই slug দিয়ে টপিক আগে থেকেই আছে")

    topic = Topic(**payload.model_dump())
    db.add(topic)
    db.commit()
    db.refresh(topic)
    return topic


@router.patch("/topics/{topic_id}", response_model=TopicOut)
def update_topic(topic_id: int, payload: TopicUpdate, db: Session = Depends(get_db)):
    topic = db.scalar(select(Topic).where(Topic.id == topic_id))
    if not topic:
        raise HTTPException(status_code=404, detail="টপিক পাওয়া যায়নি")

    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(topic, field, value)

    db.commit()
    db.refresh(topic)
    return topic
