"""অডিট লগ (কে কী বদলেছে) ও রিসাইকেল বিন — permission: compliance.manage।"""
from datetime import date, datetime, timedelta

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.api.crud import get_or_404
from app.api.deps import get_db
from app.models.compliance import ActivityLog
from app.models.user import User
from app.services import trash as trash_svc
from app.services.activity_log_service import log_activity

router = APIRouter()


def _names(db: Session, ids: set[int | None]) -> dict[int, str]:
    ids = {i for i in ids if i}
    if not ids:
        return {}
    rows = db.execute(select(User.id, User.first_name, User.last_name).where(User.id.in_(ids)))
    return {r.id: f"{r.first_name} {r.last_name}".strip() for r in rows}


def _log_out(r: ActivityLog, names: dict[int, str]) -> dict:
    return {
        "id": r.id, "actor_id": r.actor_id, "actor_name": names.get(r.actor_id, "সিস্টেম" if not r.actor_id else f"#{r.actor_id}"),
        "action": r.action, "entity_type": r.entity_type, "entity_id": r.entity_id,
        "old_data": r.old_data, "new_data": r.new_data, "created_at": r.created_at,
    }


@router.get("/logs")
def list_logs(
    actor_id: int | None = None, entity_type: str | None = None, entity_id: int | None = None,
    action: str | None = None, q: str | None = None,
    date_from: date | None = None, date_to: date | None = None,
    skip: int = 0, limit: int = 50, db: Session = Depends(get_db),
):
    limit = min(max(limit, 1), 200)
    stmt = select(ActivityLog)
    if actor_id is not None:
        stmt = stmt.where(ActivityLog.actor_id == actor_id)
    if entity_type:
        stmt = stmt.where(ActivityLog.entity_type == entity_type)
    if entity_id is not None:
        stmt = stmt.where(ActivityLog.entity_id == entity_id)
    if action:
        stmt = stmt.where(ActivityLog.action == action)
    if q:
        stmt = stmt.where(ActivityLog.action.like(f"%{q}%") | ActivityLog.entity_type.like(f"%{q}%"))
    if date_from:
        stmt = stmt.where(ActivityLog.created_at >= datetime.combine(date_from, datetime.min.time()))
    if date_to:
        stmt = stmt.where(ActivityLog.created_at < datetime.combine(date_to + timedelta(days=1), datetime.min.time()))
    total = db.scalar(select(func.count()).select_from(stmt.subquery())) or 0
    rows = list(db.scalars(stmt.order_by(ActivityLog.id.desc()).offset(max(skip, 0)).limit(limit)))
    names = _names(db, {r.actor_id for r in rows})
    return {"items": [_log_out(r, names) for r in rows], "total": total, "skip": skip, "limit": limit}


@router.get("/logs/{log_id}")
def get_log(log_id: int, db: Session = Depends(get_db)):
    r = get_or_404(db, ActivityLog, log_id, "লগ পাওয়া যায়নি")
    return _log_out(r, _names(db, {r.actor_id}))


@router.get("/trash")
def list_trash(kind: str | None = None, db: Session = Depends(get_db)):
    if kind and kind not in trash_svc.KINDS:
        raise HTTPException(status_code=400, detail="অবৈধ ধরন")
    items = trash_svc.list_trash(db, kind)
    names = _names(db, {i["deleted_by_id"] for i in items})
    for i in items:
        i["deleted_by_name"] = names.get(i["deleted_by_id"], "—")
    return items


def _deleted_or_404(db: Session, kind: str, obj_id: int):
    if kind not in trash_svc.KINDS:
        raise HTTPException(status_code=400, detail="অবৈধ ধরন")
    obj = trash_svc.load_deleted(db, kind, obj_id)
    if not obj:
        raise HTTPException(status_code=404, detail="রিসাইকেল বিনে পাওয়া যায়নি")
    return obj


@router.post("/trash/{kind}/{obj_id}/restore")
def restore(kind: str, obj_id: int, db: Session = Depends(get_db)):
    obj = _deleted_or_404(db, kind, obj_id)
    obj.deleted_at = None
    obj.deleted_by_id = None
    db.commit()
    return {"ok": True, "kind": kind, "id": obj_id}


@router.delete("/trash/{kind}/{obj_id}", status_code=204)
def purge(kind: str, obj_id: int, db: Session = Depends(get_db)):
    obj = _deleted_or_404(db, kind, obj_id)
    if not trash_svc.purge_one(db, kind, obj):
        raise HTTPException(status_code=409, detail="অন্য তথ্য এটির উপর নির্ভর করে — স্থায়ীভাবে মোছা যাচ্ছে না")
    db.commit()


@router.post("/trash/purge-expired")
def purge_expired(db: Session = Depends(get_db)):
    return {"purged": trash_svc.purge_expired(db)}
