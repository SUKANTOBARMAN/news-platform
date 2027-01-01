"""ইন-অ্যাপ নোটিফিকেশন হেল্পার (commit কলারের দায়িত্ব)।"""
from datetime import datetime, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.marketing import Notification
from app.models.user import Role, User


def users_with_permission(db: Session, permission: str, *, exclude_id: int | None = None) -> list[int]:
    """সক্রিয় ইউজার যাদের পারমিশন আছে (super_admin সহ)।"""
    ids: list[int] = []
    for u in db.scalars(select(User).where(User.is_active.is_(True)).join(User.roles).join(Role.permissions, isouter=True).distinct()):
        if u.id != exclude_id and u.has_permission(permission):
            ids.append(u.id)
    return ids


def notify(db: Session, user_ids: list[int], *, type: str, title: str, body: str | None = None, url: str | None = None) -> None:
    now = datetime.now(timezone.utc).replace(tzinfo=None)
    for uid in dict.fromkeys(user_ids):
        db.add(Notification(user_id=uid, type=type, title=title, body=body, action_url=url, created_at=now))
