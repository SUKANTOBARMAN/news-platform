"""
Shared FastAPI dependencies -- get_db, get_current_user ইত্যাদি এখানে থাকবে।
"""
from collections.abc import Generator

from datetime import timezone

from fastapi import Depends, HTTPException, Request, status
from fastapi.security import OAuth2PasswordBearer
from jose import JWTError
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.security import decode_access_token
from app.db.session import get_db as _get_db
from app.models.user import User

get_db = _get_db

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="api/v1/auth/login", auto_error=False)


def get_current_user(
    token: str | None = Depends(oauth2_scheme),
    db: Session = Depends(get_db),
) -> User:
    """যেকোনো route-এ ব্যবহার করতে: current_user: User = Depends(get_current_user)"""
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="অথেন্টিকেশন ব্যর্থ — লগইন করা প্রয়োজন",
        headers={"WWW-Authenticate": "Bearer"},
    )
    if token is None:
        raise credentials_exception
    try:
        payload = decode_access_token(token)
        user_id_str = payload.get("sub")
        if user_id_str is None:
            raise credentials_exception
        user_id = int(user_id_str)
    except (JWTError, ValueError) as e:
        raise credentials_exception from e

    user = db.scalar(select(User).where(User.id == user_id))
    if user is None or not user.is_active:
        raise credentials_exception
    if _token_revoked(user, payload):
        raise credentials_exception
    db.info["actor_id"] = user.id  # স্বয়ংক্রিয় অডিট লগের জন্য (app/core/orm_events.py)
    return user


def _token_revoked(user: User, payload: dict) -> bool:
    """পাসওয়ার্ড বদল/লগআউট-অল-এর আগে ইস্যু হওয়া টোকেন বাতিল।"""
    valid_after = user.tokens_valid_after
    iat = payload.get("iat")
    if valid_after is None:
        return False
    if iat is None:
        return True
    return float(iat) < valid_after.replace(tzinfo=timezone.utc).timestamp()


def get_current_user_optional(
    token: str | None = Depends(oauth2_scheme),
    db: Session = Depends(get_db),
) -> User | None:
    """
    get_current_user()-এর মতোই কিন্তু টোকেন না থাকলে/ভুল হলে 401 রেইজ না করে
    None রিটার্ন করে -- যেসব endpoint লগইন ছাড়াও কাজ করে কিন্তু লগইন থাকলে
    আলাদা আচরণ করে (যেমন paywall check) সেখানে ব্যবহার হয়।
    """
    if token is None:
        return None
    try:
        payload = decode_access_token(token)
        user_id_str = payload.get("sub")
        if user_id_str is None:
            return None
        user_id = int(user_id_str)
    except (JWTError, ValueError):
        return None

    user = db.scalar(select(User).where(User.id == user_id))
    if not user or not user.is_active or _token_revoked(user, payload):
        return None
    return user


def require_permission(permission_name: str):
    """ব্যবহার: current_user: User = Depends(require_permission("articles.publish"))"""

    def checker(current_user: User = Depends(get_current_user)) -> User:
        if not current_user.has_permission(permission_name):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"এই কাজের জন্য '{permission_name}' পারমিশন দরকার",
            )
        return current_user

    return checker


def require_any_permission(*permission_names: str):
    """যেকোনো একটা permission থাকলেই চলবে।"""

    def checker(current_user: User = Depends(get_current_user)) -> User:
        if not any(current_user.has_permission(p) for p in permission_names):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="এই কাজের জন্য আপনার অনুমতি নেই",
            )
        return current_user

    return checker


def require_read_write(read_permission: str, write_permission: str):
    """GET/HEAD-এ read বা write যেকোনোটা, বাকি মেথডে শুধু write permission লাগবে।"""

    def checker(request: Request, current_user: User = Depends(get_current_user)) -> User:
        if request.method in ("GET", "HEAD", "OPTIONS"):
            ok = current_user.has_permission(read_permission) or current_user.has_permission(write_permission)
        else:
            ok = current_user.has_permission(write_permission)
        if not ok:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="এই কাজের জন্য আপনার অনুমতি নেই",
            )
        return current_user

    return checker
