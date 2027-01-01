"""রিয়েল-টাইম সহ-সম্পাদনা: collab সার্ভিস (Node/Hocuspocus) এই এন্ডপয়েন্টগুলো ব্যবহার করে।

- GET /editorial/articles/{id}/collab-access  → ব্যবহারকারীর টোকেনে: সে কি লিখতে পারবে? (সার্ভিস নিজে যাচাই করে না)
- /internal/collab/*                          → শুধু সার্ভিস-টোকেনসহ (X-Service-Token); nginx বাইরে থেকে বন্ধ রাখে
"""
import base64
import hashlib
import hmac
import uuid
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, Header, HTTPException
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_db
from app.api.v1.editorial.articles import _can_edit
from app.core.config import settings
from app.models.article import Article, ArticleCollabState
from app.models.user import User

router = APIRouter()          # /editorial/articles/...
internal_router = APIRouter() # /internal/collab/...

PRESENCE_TTL_SECONDS = 90
_COLORS = ["#e11d48", "#2563eb", "#059669", "#d97706", "#7c3aed", "#0891b2", "#db2777", "#4d7c0f", "#ea580c", "#475569"]


def _utcnow() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


def collab_active(db: Session, article_id: int) -> bool:
    """কেউ এখন সহ-সম্পাদনা সেশনে আছে? (collab সার্ভিস হার্টবিট দিয়ে active_until বাড়ায়)"""
    if not settings.COLLAB_ENABLED:
        return False
    row = db.get(ArticleCollabState, article_id)
    return bool(row and row.active_until and row.active_until > _utcnow())


def reset_state(db: Session, article_id: int) -> None:
    """Yjs অবস্থা মুছে নতুন epoch দেয় (ক্লাসিক সেভ/রোলব্যাকের পর) — পুরনো অফলাইন কপি আর মিশবে না।"""
    row = db.get(ArticleCollabState, article_id)
    if row and (row.state or row.epoch):
        row.state = None
        row.epoch = uuid.uuid4().hex


def _row(db: Session, article_id: int) -> ArticleCollabState:
    row = db.get(ArticleCollabState, article_id)
    if not row:
        row = ArticleCollabState(article_id=article_id, epoch=uuid.uuid4().hex)
        db.add(row)
    elif not row.epoch:
        row.epoch = uuid.uuid4().hex
    return row


def can_write_collab(db: Session, article: Article, user: User) -> bool:
    if not _can_edit(db, article, user):
        return False
    # কঠোর ফ্রিজ: রিভিউ/অনুমোদন/প্রকাশের পর শুধু edit_any
    if article.status != "draft" and not user.has_permission("articles.edit_any"):
        return False
    return True


@router.get("/{article_id}/collab-access")
def collab_access(article_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    article = db.get(Article, article_id)
    if not article:
        raise HTTPException(404, "আর্টিকেল পাওয়া যায়নি")
    name = f"{user.first_name} {user.last_name}".strip() or f"ব্যবহারকারী {user.id}"
    can_view = _can_edit(db, article, user) or user.has_permission("articles.review") or user.has_permission("articles.approve")
    if not can_view:
        raise HTTPException(403, "এই লেখায় ঢোকার অনুমতি নেই")
    epoch = None
    if settings.COLLAB_ENABLED:
        epoch = _row(db, article.id).epoch
        db.commit()
    return {
        "epoch": epoch,
        "enabled": settings.COLLAB_ENABLED,
        "can_write": can_write_collab(db, article, user),
        "max_writers": settings.COLLAB_MAX_WRITERS,
        "user": {"id": user.id, "name": name, "color": _COLORS[user.id % len(_COLORS)]},
    }


def require_service(x_service_token: str | None = Header(default=None)) -> None:
    expected = settings.COLLAB_SERVICE_TOKEN
    if not settings.COLLAB_ENABLED or not expected or not x_service_token:
        raise HTTPException(404, "Not found")
    if not hmac.compare_digest(
        hashlib.sha256(x_service_token.encode()).digest(), hashlib.sha256(expected.encode()).digest()
    ):
        raise HTTPException(404, "Not found")


class StateIn(BaseModel):
    state: str  # base64 Yjs update


class PresenceIn(BaseModel):
    writers: int


@internal_router.get("/{article_id}/state", dependencies=[Depends(require_service)])
def get_state(article_id: int, db: Session = Depends(get_db)):
    if not db.get(Article, article_id):
        raise HTTPException(404, "আর্টিকেল পাওয়া যায়নি")
    row = db.get(ArticleCollabState, article_id)
    if not row or not row.state:
        return {"state": None}
    return {"state": base64.b64encode(row.state).decode()}


@internal_router.put("/{article_id}/state", dependencies=[Depends(require_service)])
def put_state(article_id: int, payload: StateIn, db: Session = Depends(get_db)):
    if not db.get(Article, article_id):
        raise HTTPException(404, "আর্টিকেল পাওয়া যায়নি")
    try:
        raw = base64.b64decode(payload.state, validate=True)
    except Exception:
        raise HTTPException(400, "state বৈধ base64 নয়")
    if len(raw) > 15_000_000:
        raise HTTPException(413, "state অতিরিক্ত বড়")
    row = _row(db, article_id)
    row.state = raw
    row.updated_at = _utcnow()
    db.commit()
    return {"ok": True}


@internal_router.put("/{article_id}/presence", dependencies=[Depends(require_service)])
def put_presence(article_id: int, payload: PresenceIn, db: Session = Depends(get_db)):
    if not db.get(Article, article_id):
        raise HTTPException(404, "আর্টিকেল পাওয়া যায়নি")
    row = _row(db, article_id)
    row.active_until = _utcnow() + timedelta(seconds=PRESENCE_TTL_SECONDS) if payload.writers > 0 else None
    db.commit()
    return {"ok": True}
