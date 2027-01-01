"""
ORM-স্তরের দুটি স্বয়ংক্রিয় ব্যবস্থা (সব মডেলে, কোনো route বদলানো ছাড়াই):

১. সফট-ডিলিট: SoftDeleteMixin-যুক্ত মডেলের সব SELECT-এ `deleted_at IS NULL` বসে।
   মোছা রেকর্ডসহ পড়তে: `db.execute(stmt.execution_options(include_deleted=True))`।
২. অডিট লগ: লগইন-করা ইউজারের (session.info["actor_id"]) প্রতিটি তৈরি/বদল/মোছা
   `activity_logs`-এ যায় — বদলানো কলামের আগে/পরের মানসহ।
"""
from datetime import date, datetime, timezone
from decimal import Decimal
from typing import Any

from sqlalchemy import event, inspect
from sqlalchemy.orm import Session, with_loader_criteria

from app.models.base import SoftDeleteMixin
from app.models.compliance import ActivityLog


@event.listens_for(Session, "do_orm_execute")
def _soft_delete_filter(state) -> None:
    if (
        state.is_select
        and not state.is_column_load
        and not state.execution_options.get("include_deleted", False)
    ):
        state.statement = state.statement.options(
            with_loader_criteria(
                SoftDeleteMixin,
                lambda cls: cls.deleted_at.is_(None),
                include_aliases=True,
            )
        )


# ── অডিট ──

# এই টেবিলগুলোর বদল লগ হয় না (নিজেই লগ/ইতিহাস, বা অতি-ঘন, বা আলাদা করে লগ হয়)
_SKIP_TABLES = {
    "activity_logs", "page_revisions", "refresh_tokens", "auth_tokens", "otps", "users", "roles",
    "user_devices", "article_status_history", "article_revisions", "editorial_locks",
    "read_history", "content_performance_snapshots", "revenue_attributions",
    "poll_votes", "article_reactions", "comment_reactions", "webhook_logs",
    "subscription_events", "notifications",
}
_IGNORED_COLUMNS = {
    "updated_at", "created_at", "view_count", "last_active_at", "last_login_at",
    "deleted_by_id",
}
_SECRET_HINTS = ("password", "secret", "token", "api_key")
_MAX_LEN = 500


def _clean(name: str, value: Any) -> Any:
    if any(h in name for h in _SECRET_HINTS):
        return "***"
    if value is None or isinstance(value, (bool, int, float)):
        return value
    if isinstance(value, Decimal):
        return float(value)
    if isinstance(value, (datetime, date)):
        return value.isoformat()
    text = value if isinstance(value, str) else repr(value)
    return text if len(text) <= _MAX_LEN else text[:_MAX_LEN] + "…"


def _row(actor_id: int, obj: Any, verb: str, old: dict | None, new: dict | None) -> dict:
    return {
        "actor_id": actor_id,
        "action": f"{obj.__table__.name}.{verb}",
        "entity_type": type(obj).__name__,
        "entity_id": getattr(obj, "id", None) or 0,
        "old_data": old or None,
        "new_data": new or None,
        "created_at": datetime.now(timezone.utc).replace(tzinfo=None),
    }


def _changes(obj: Any) -> tuple[dict, dict]:
    old, new = {}, {}
    for attr in inspect(obj).mapper.column_attrs:
        if attr.key in _IGNORED_COLUMNS:
            continue
        hist = inspect(obj).attrs[attr.key].history
        if not hist.has_changes():
            continue
        before = hist.deleted[0] if hist.deleted else None
        after = hist.added[0] if hist.added else None
        if before == after:
            continue
        old[attr.key] = _clean(attr.key, before)
        new[attr.key] = _clean(attr.key, after)
    return old, new


@event.listens_for(Session, "after_flush")
def _audit_after_flush(session: Session, flush_context) -> None:
    actor_id = session.info.get("actor_id")
    if not actor_id:
        return
    rows: list[dict] = []
    for obj in session.new:
        if not hasattr(obj, "__table__") or obj.__table__.name in _SKIP_TABLES:
            continue
        data = {}
        for attr in inspect(obj).mapper.column_attrs:
            if attr.key in _IGNORED_COLUMNS or attr.key == "id":
                continue
            v = getattr(obj, attr.key, None)
            if v is not None:
                data[attr.key] = _clean(attr.key, v)
        rows.append(_row(actor_id, obj, "created", None, data))
    for obj in session.dirty:
        if not hasattr(obj, "__table__") or obj.__table__.name in _SKIP_TABLES:
            continue
        old, new = _changes(obj)
        if not new and not old:
            continue
        verb = "updated"
        if "deleted_at" in new:
            verb = "deleted" if new["deleted_at"] else "restored"
        rows.append(_row(actor_id, obj, verb, old, new))
    for obj in session.deleted:
        if not hasattr(obj, "__table__") or obj.__table__.name in _SKIP_TABLES:
            continue
        rows.append(_row(actor_id, obj, "purged", None, None))
    if rows:
        session.connection().execute(ActivityLog.__table__.insert(), rows)


# ── ৩. ক্যাশ এপক + CDN purge (ধাপ ৫) ──
# পাবলিক পাতায় যা দেখা যায় এমন মডেল বদলে commit হলে ক্যাশের এপক বাড়ে।
_PUBLIC_TABLES = {
    "articles", "article_blocks", "article_authors", "article_tags", "article_related", "article_translations",
    "categories", "tags", "topics", "institutions", "media_assets", "settings", "menus", "menu_items", "pages",
}
_IGNORED_ARTICLE_COLS = {"view_count", "comment_count", "updated_at"}


def _public_change(obj) -> tuple[bool, str | None]:
    table = getattr(obj, "__tablename__", None)
    if table not in _PUBLIC_TABLES:
        return False, None
    insp = inspect(obj)
    if table == "articles" and insp.persistent:
        changed = {a.key for a in insp.attrs if a.history.has_changes()}
        if changed and changed <= _IGNORED_ARTICLE_COLS:
            return False, None
    return True, getattr(obj, "slug", None) if table == "articles" else None


@event.listens_for(Session, "after_flush")
def _cache_mark(session: Session, flush_context) -> None:
    touched = False
    slugs: set[str] = session.info.setdefault("_purge_slugs", set())
    for obj in (*session.new, *session.dirty, *session.deleted):
        hit, slug = _public_change(obj)
        touched = touched or hit
        if slug:
            slugs.add(slug)
            old = inspect(obj).attrs.slug.history.deleted if hasattr(obj, "slug") else ()
            slugs.update(old or ())
    if touched:
        session.info["_cache_dirty"] = True


@event.listens_for(Session, "after_commit")
def _cache_bump(session: Session) -> None:
    if session.info.pop("_cache_dirty", False):
        from app.core import cache

        cache.bump_epoch()
        slugs = sorted(session.info.pop("_purge_slugs", set()))
        from app.services import cdn

        cdn.schedule_purge(slugs)
    else:
        session.info.pop("_purge_slugs", None)


@event.listens_for(Session, "after_rollback")
def _cache_reset(session: Session) -> None:
    session.info.pop("_cache_dirty", None)
    session.info.pop("_purge_slugs", None)
