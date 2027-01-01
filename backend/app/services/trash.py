"""রিসাইকেল বিন: সফট-ডিলিট করা রেকর্ডের তালিকা, পুনরুদ্ধার, স্থায়ী মোছা, মেয়াদ-শেষের পরিষ্কার।"""
from datetime import datetime, timedelta, timezone

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.ads import ClassifiedAd
from app.models.integrity import Event
from app.models.marketing import Poll, PollVote
from app.models.multimedia import Podcast
from app.models.settings import Page
from app.utils.uploads import delete_upload

# kind → (মডেল, শিরোনামের কলাম, বাংলা নাম)
KINDS = {
    "page": (Page, "title", "পেজ"),
    "poll": (Poll, "question", "পোল"),
    "podcast": (Podcast, "title", "পডকাস্ট"),
    "event": (Event, "title", "ইভেন্ট"),
    "classified": (ClassifiedAd, "title", "ক্লাসিফাইড"),
}


def _now() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


def load_deleted(db: Session, kind: str, obj_id: int):
    model = KINDS[kind][0]
    return db.scalar(
        select(model).where(model.id == obj_id, model.deleted_at.is_not(None)).execution_options(include_deleted=True)
    )


def list_trash(db: Session, kind: str | None = None) -> list[dict]:
    items: list[dict] = []
    now = _now()
    for k, (model, title_col, label) in KINDS.items():
        if kind and k != kind:
            continue
        rows = db.scalars(
            select(model).where(model.deleted_at.is_not(None)).execution_options(include_deleted=True)
        )
        for r in rows:
            left = settings.TRASH_RETENTION_DAYS - (now - r.deleted_at).days
            items.append({
                "kind": k, "kind_label": label, "id": r.id, "title": getattr(r, title_col),
                "deleted_at": r.deleted_at, "deleted_by_id": r.deleted_by_id, "days_left": max(left, 0),
            })
    items.sort(key=lambda x: x["deleted_at"], reverse=True)
    return items


def purge_one(db: Session, kind: str, obj) -> bool:
    """স্থায়ীভাবে মোছে। অন্য রেকর্ড আটকে রাখলে False (রিসাইকেল বিনেই থাকে)।"""
    urls: list[str | None] = []
    try:
        if kind == "poll":
            for v in db.scalars(select(PollVote).where(PollVote.poll_id == obj.id)):
                db.delete(v)
        if kind == "podcast":
            urls.append(obj.cover_image_url)
            urls.extend(ep.audio_url for ep in obj.episodes)
        db.delete(obj)
        db.flush()
    except IntegrityError:
        db.rollback()
        return False
    for u in urls:
        delete_upload(u)
    return True


def purge_expired(db: Session) -> int:
    cutoff = _now() - timedelta(days=settings.TRASH_RETENTION_DAYS)
    n = 0
    for k, (model, _t, _l) in KINDS.items():
        rows = list(db.scalars(
            select(model).where(model.deleted_at.is_not(None), model.deleted_at < cutoff).execution_options(include_deleted=True)
        ))
        for r in rows:
            if purge_one(db, k, r):
                n += 1
    db.commit()
    return n
