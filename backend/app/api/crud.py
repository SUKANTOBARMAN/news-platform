"""ছোট CRUD হেল্পার — PATCH/DELETE এন্ডপয়েন্টে বারবার একই কোড এড়াতে (SYNC)।"""
from typing import Any, TypeVar

from fastapi import HTTPException
from pydantic import BaseModel
from sqlalchemy import func, select
from sqlalchemy.orm import Session

T = TypeVar("T")


def get_or_404(db: Session, model: type[T], obj_id: int, msg: str = "পাওয়া যায়নি") -> T:
    obj = db.get(model, obj_id)
    if not obj:
        raise HTTPException(status_code=404, detail=msg)
    return obj


def apply_update(obj: Any, payload: BaseModel, *, skip: set[str] | None = None) -> dict:
    """শুধু পাঠানো ফিল্ড বসায় (exclude_unset)। পরিবর্তিত ফিল্ড ফেরত দেয়।"""
    data = payload.model_dump(exclude_unset=True)
    for k in skip or ():
        data.pop(k, None)
    for k, v in data.items():
        setattr(obj, k, v)
    return data


def ensure_unique(db: Session, model: Any, column: str, value: Any, exclude_id: int | None, msg: str) -> None:
    col = getattr(model, column)
    stmt = select(model.id).where(col == value)
    if exclude_id is not None:
        stmt = stmt.where(model.id != exclude_id)
    if db.scalar(stmt) is not None:
        raise HTTPException(status_code=400, detail=msg)


def count_refs(db: Session, model: Any, column: str, value: Any) -> int:
    return db.scalar(select(func.count()).select_from(model).where(getattr(model, column) == value)) or 0


def block_if_used(count: int, msg: str) -> None:
    if count:
        raise HTTPException(status_code=409, detail=msg)


def soft_delete(db: Session, obj: Any, actor_id: int | None = None) -> None:
    """SoftDeleteMixin-যুক্ত রেকর্ড রিসাইকেল বিনে পাঠায় (commit caller করবে)।"""
    from datetime import datetime, timezone

    obj.deleted_at = datetime.now(timezone.utc).replace(tzinfo=None)
    obj.deleted_by_id = actor_id
