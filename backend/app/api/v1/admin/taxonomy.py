"""
Module 5 — Taxonomy & Discovery (অ্যাডমিন CRUD)
Role: admin (ক্যাটাগরি/ট্যাগ/টপিক তৈরি ও এডিট করা)

নোট: এই ফাইলটা README-এর মূল ম্যাপিং টেবিলে ছিল না (শুধু public/taxonomy.py
লেখা ছিল) -- কিন্তু ক্যাটাগরি তৈরি/এডিট করা কারো না কারো করতে হবে, তাই এখানে
অ্যাডমিন CRUD যোগ করা হলো। production-এ যাওয়ার আগে require_permission()
দিয়ে সুরক্ষিত করা উচিত।
"""
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.api.crud import apply_update, ensure_unique, get_or_404
from app.api.deps import get_db
from app.models.article import Article, article_tags
from app.models.taxonomy import Category, Tag, Topic
from app.schemas.taxonomy import (
    CategoryCreate,
    CategoryOut,
    CategoryReorderIn,
    CategoryUpdate,
    TagUpdate,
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



# ── Phase 3 ──


@router.get("/tags", response_model=list[TagOut])
def list_tags_admin(q: str | None = None, skip: int = 0, limit: int = 100, db: Session = Depends(get_db)):
    stmt = select(Tag).order_by(Tag.name)
    if q:
        stmt = stmt.where(Tag.name.like(f"%{q}%"))
    return list(db.scalars(stmt.offset(max(skip, 0)).limit(min(max(limit, 1), 500))))


@router.patch("/tags/{tag_id}", response_model=TagOut)
def update_tag(tag_id: int, payload: TagUpdate, db: Session = Depends(get_db)):
    tag = get_or_404(db, Tag, tag_id, "ট্যাগ পাওয়া যায়নি")
    if payload.slug is not None:
        ensure_unique(db, Tag, "slug", payload.slug, tag.id, "এই slug দিয়ে ট্যাগ আগে থেকেই আছে")
    apply_update(tag, payload)
    db.commit()
    db.refresh(tag)
    return tag


@router.post("/tags/{tag_id}/merge/{target_id}", response_model=TagOut)
def merge_tag(tag_id: int, target_id: int, db: Session = Depends(get_db)):
    """সদৃশ ট্যাগ একত্র করা: tag_id-এর সব আর্টিকেল target_id-তে যায়, তারপর tag_id মুছে যায়।"""
    if tag_id == target_id:
        raise HTTPException(status_code=400, detail="একই ট্যাগ নিজের সাথে মার্জ করা যায় না")
    src = get_or_404(db, Tag, tag_id, "ট্যাগ পাওয়া যায়নি")
    dst = get_or_404(db, Tag, target_id, "টার্গেট ট্যাগ পাওয়া যায়নি")
    existing = set(db.scalars(select(article_tags.c.article_id).where(article_tags.c.tag_id == dst.id)))
    for aid in db.scalars(select(article_tags.c.article_id).where(article_tags.c.tag_id == src.id)):
        if aid not in existing:
            db.execute(article_tags.insert().values(article_id=aid, tag_id=dst.id))
    db.execute(article_tags.delete().where(article_tags.c.tag_id == src.id))
    dst.article_count = db.scalar(
        select(func.count()).select_from(article_tags).where(article_tags.c.tag_id == dst.id)
    ) or 0
    db.delete(src)
    db.commit()
    db.refresh(dst)
    return dst


@router.get("/topics", response_model=list[TopicOut])
def list_topics_admin(db: Session = Depends(get_db)):
    return list(db.scalars(select(Topic).order_by(Topic.id.desc())))


@router.delete("/topics/{topic_id}", status_code=204)
def delete_topic(topic_id: int, db: Session = Depends(get_db)):
    topic = get_or_404(db, Topic, topic_id, "টপিক পাওয়া যায়নি")
    db.delete(topic)
    db.commit()


@router.post("/categories/reorder", status_code=200)
def reorder_categories(payload: CategoryReorderIn, db: Session = Depends(get_db)):
    cats = {c.id: c for c in db.scalars(select(Category).where(Category.id.in_(payload.category_ids)))}
    missing = [i for i in payload.category_ids if i not in cats]
    if missing:
        raise HTTPException(status_code=404, detail=f"ক্যাটাগরি পাওয়া যায়নি: {missing}")
    for pos, cid in enumerate(payload.category_ids):
        cats[cid].sort_order = pos
    db.commit()
    return {"ok": True, "count": len(cats)}
