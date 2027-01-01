"""
Password hashing ও JWT token তৈরি/ভেরিফাই করার হেল্পার।
"""
from datetime import datetime, timedelta, timezone

from jose import jwt
from passlib.context import CryptContext

from app.core.config import settings

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")


def hash_password(password: str) -> str:
    return pwd_context.hash(password)


def verify_password(plain_password: str, hashed_password: str) -> bool:
    return pwd_context.verify(plain_password, hashed_password)


def create_access_token(subject: str, expires_minutes: int | None = None, sid: str | None = None) -> str:
    now = datetime.now(timezone.utc)
    expire = now + timedelta(minutes=expires_minutes or settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    # iat (float): পাসওয়ার্ড বদল/লগআউট-অল-এর পর পুরোনো টোকেন সঙ্গে সঙ্গে বাতিল করতে
    payload = {"sub": subject, "exp": expire, "iat": now.timestamp()}
    if sid:
        payload["sid"] = sid
    return jwt.encode(payload, settings.SECRET_KEY, algorithm=settings.ALGORITHM)


def decode_access_token(token: str) -> dict:
    return jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM], options={"verify_iat": False})
