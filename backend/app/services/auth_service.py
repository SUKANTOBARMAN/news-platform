"""রিফ্রেশ টোকেন, পাসওয়ার্ড-রিসেট ও ইমেইল-যাচাই টোকেনের লজিক (SYNC)।"""
import hashlib
import secrets
import uuid
from datetime import datetime, timedelta, timezone

from fastapi import HTTPException
from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.security import create_access_token
from app.models.user import AuthToken, RefreshToken, User
from app.services.mailer import frontend_url


def utcnow() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


def _hash(raw: str) -> str:
    return hashlib.sha256(raw.encode()).hexdigest()


# ── রিফ্রেশ টোকেন / সেশন ──


def _label(user_agent: str | None) -> str:
    ua = (user_agent or "").lower()
    browser = next((n for k, n in [("edg", "Edge"), ("chrome", "Chrome"), ("firefox", "Firefox"), ("safari", "Safari")] if k in ua), None)
    os_ = next((n for k, n in [("android", "Android"), ("iphone", "iPhone"), ("windows", "Windows"), ("mac os", "macOS"), ("linux", "Linux")] if k in ua), None)
    if browser and os_:
        return f"{browser} · {os_}"
    return browser or os_ or "অজানা ডিভাইস"


def issue_tokens(db: Session, user: User, *, user_agent: str | None, ip: str | None, family_id: str | None = None, label: str | None = None) -> dict:
    """নতুন access + refresh জোড়া। family_id দিলে সেই সেশনেরই ঘূর্ণন।"""
    family = family_id or str(uuid.uuid4())
    raw = secrets.token_urlsafe(48)
    now = utcnow()
    db.add(RefreshToken(
        user_id=user.id, family_id=family, token_hash=_hash(raw),
        device_label=label or _label(user_agent), ip_address=(ip or "")[:64] or None,
        created_at=now, last_used_at=now,
        expires_at=now + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS),
    ))
    db.flush()
    return {
        "access_token": create_access_token(subject=str(user.id), sid=family),
        "refresh_token": raw,
        "token_type": "bearer",
        "expires_in": settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
    }


def revoke_family(db: Session, family_id: str) -> None:
    db.execute(update(RefreshToken).where(RefreshToken.family_id == family_id, RefreshToken.revoked_at.is_(None)).values(revoked_at=utcnow()))


def revoke_all(db: Session, user: User, *, except_family: str | None = None) -> None:
    stmt = update(RefreshToken).where(RefreshToken.user_id == user.id, RefreshToken.revoked_at.is_(None))
    if except_family:
        stmt = stmt.where(RefreshToken.family_id != except_family)
    db.execute(stmt.values(revoked_at=utcnow()))
    if not except_family:
        user.tokens_valid_after = utcnow()


def rotate(db: Session, raw: str, *, user_agent: str | None, ip: str | None) -> dict:
    bad = HTTPException(status_code=401, detail="সেশনের মেয়াদ শেষ — আবার লগইন করুন")
    row = db.scalar(select(RefreshToken).where(RefreshToken.token_hash == _hash(raw)))
    if not row:
        raise bad
    if row.revoked_at is not None:
        # বাতিল টোকেন আবার এসেছে — চুরির সম্ভাবনা, পুরো সেশন-family বাতিল
        revoke_family(db, row.family_id)
        db.commit()
        raise bad
    if row.expires_at < utcnow():
        raise bad
    user = db.get(User, row.user_id)
    if not user or not user.is_active:
        raise bad
    row.revoked_at = utcnow()
    tokens = issue_tokens(db, user, user_agent=user_agent, ip=ip, family_id=row.family_id, label=row.device_label)
    db.commit()
    return tokens


# ── লিংক-টোকেন (রিসেট / ইমেইল যাচাই) ──


def create_link_token(db: Session, user: User, purpose: str, ttl: timedelta) -> str:
    db.execute(update(AuthToken).where(AuthToken.user_id == user.id, AuthToken.purpose == purpose, AuthToken.used_at.is_(None)).values(used_at=utcnow()))
    raw = secrets.token_urlsafe(40)
    now = utcnow()
    db.add(AuthToken(user_id=user.id, purpose=purpose, token_hash=_hash(raw), expires_at=now + ttl, created_at=now))
    db.flush()
    return raw


def consume_link_token(db: Session, raw: str, purpose: str) -> User:
    row = db.scalar(select(AuthToken).where(AuthToken.token_hash == _hash(raw), AuthToken.purpose == purpose))
    if not row or row.used_at is not None or row.expires_at < utcnow():
        raise HTTPException(status_code=400, detail="লিংকটি অবৈধ বা মেয়াদোত্তীর্ণ — নতুন লিংক চান")
    user = db.get(User, row.user_id)
    if not user:
        raise HTTPException(status_code=400, detail="লিংকটি অবৈধ বা মেয়াদোত্তীর্ণ — নতুন লিংক চান")
    row.used_at = utcnow()
    return user


def verification_email(db: Session, user: User) -> tuple[str, str, str]:
    raw = create_link_token(db, user, "email_verify", timedelta(hours=settings.EMAIL_VERIFY_EXPIRE_HOURS))
    link = f"{frontend_url()}/verify-email?token={raw}"
    return (user.email, f"{settings.SITE_NAME} — ইমেইল যাচাই করুন",
            f"আপনার ইমেইল যাচাই করতে এই লিংকে যান ({settings.EMAIL_VERIFY_EXPIRE_HOURS} ঘণ্টা বৈধ):\n{link}\n")


def reset_email(db: Session, user: User) -> tuple[str, str, str]:
    raw = create_link_token(db, user, "password_reset", timedelta(minutes=settings.PASSWORD_RESET_EXPIRE_MINUTES))
    link = f"{frontend_url()}/reset-password?token={raw}"
    return (user.email, f"{settings.SITE_NAME} — পাসওয়ার্ড রিসেট",
            f"নতুন পাসওয়ার্ড দিতে এই লিংকে যান ({settings.PASSWORD_RESET_EXPIRE_MINUTES} মিনিট বৈধ, একবারই কাজ করবে):\n{link}\n\n"
               "আপনি অনুরোধ না করে থাকলে এই ইমেইল উপেক্ষা করুন।\n")
