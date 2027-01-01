"""
Module 2 — Identity & Access Management (auth অংশ, সম্পূর্ণ)
Role: auth (অথেন্টিকেশন — রেজিস্ট্রেশন, লগইন, OTP, টোকেন)

দেখো System Design Section 12 (Sanctum-স্টাইল Auth Flow) — এই ফাইলের
লজিক সেই ফ্লো-এর Python/JWT-ভার্সন।
"""
import secrets
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Request, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_db, oauth2_scheme
from app.core.config import settings
from app.core.ratelimit import rate_limit
from app.core.security import (
    decode_access_token,
    hash_password,
    verify_password,
)
from app.models.user import Otp, RefreshToken, User
from app.services import auth_service as svc
from app.services.mailer import send_email
from app.schemas.user import (
    ForgotPasswordIn,
    LoginIn,
    RefreshIn,
    ResetPasswordIn,
    SessionOut,
    VerifyEmailIn,
    OtpRequestIn,
    OtpVerifyIn,
    TokenOut,
    UserCreate,
    UserOut,
)

router = APIRouter()


def _utcnow() -> datetime:
    """
    Naive UTC datetime রিটার্ন করে (timezone info ছাড়া) -- কারণ MySQL/SQLite-এ
    DATETIME কলাম naive হিসেবে স্টোর হয়। timezone-aware datetime ব্যবহার করলে
    DB থেকে ফেরত আসা naive datetime-এর সাথে তুলনা করতে গেলে
    "can't compare offset-naive and offset-aware datetimes" এরর আসে -- তাই পুরো
    অ্যাপে সবসময় এই হেল্পার দিয়ে naive UTC ব্যবহার করা হয়, ধারাবাহিকতা বজায় রাখতে।
    """
    return datetime.now(timezone.utc).replace(tzinfo=None)


def _client_ip(request: Request) -> str | None:
    fwd = request.headers.get("x-forwarded-for")
    if fwd:
        return fwd.split(",")[0].strip()
    return request.client.host if request.client else None


OTP_EXPIRE_MINUTES = 10
OTP_MAX_ATTEMPTS = 5


@router.post("/register", response_model=UserOut, status_code=status.HTTP_201_CREATED, dependencies=[Depends(rate_limit("register", 20, 3600))])
def register(payload: UserCreate, background: BackgroundTasks, db: Session = Depends(get_db)):
    existing = db.scalar(select(User).where(User.email == payload.email))
    if existing:
        raise HTTPException(status_code=400, detail="এই ইমেইল দিয়ে ইতিমধ্যে অ্যাকাউন্ট আছে")

    user = User(
        first_name=payload.first_name,
        last_name=payload.last_name,
        email=payload.email,
        phone=payload.phone,
        password_hash=hash_password(payload.password),
    )
    db.add(user)
    db.flush()
    mail = svc.verification_email(db, user)
    db.commit()
    db.refresh(user)
    background.add_task(send_email, *mail)
    return user


@router.post("/login", response_model=TokenOut, dependencies=[Depends(rate_limit("login", 10, 300))])
def login(payload: LoginIn, request: Request, db: Session = Depends(get_db)):
    """
    ইমেইল + পাসওয়ার্ড দিয়ে লগইন — সফল হলে JWT access token রিটার্ন করে।

    নোট: rate limiting (Redis দিয়ে, "৫ বার ভুল দিলে ৫ মিনিট ব্লক" — দেখো
    System Design Section 12) এখনো ইমপ্লিমেন্ট করা হয়নি, brute-force
    প্রোটেকশনের জন্য এটা প্রোডাকশনে যাওয়ার আগে যোগ করা জরুরি।
    """
    user = db.scalar(select(User).where(User.email == payload.email))
    if not user or not user.password_hash or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="ইমেইল বা পাসওয়ার্ড ভুল",
        )

    if not user.is_active:
        raise HTTPException(status_code=403, detail="এই অ্যাকাউন্ট নিষ্ক্রিয় করা হয়েছে — সাপোর্টে যোগাযোগ করুন")

    user.last_login_at = _utcnow()
    tokens = svc.issue_tokens(db, user, user_agent=request.headers.get("user-agent"), ip=_client_ip(request))
    db.commit()
    return TokenOut(**tokens)


@router.post("/otp/request", status_code=status.HTTP_204_NO_CONTENT, dependencies=[Depends(rate_limit("otp-request", 5, 600))])
def request_otp(payload: OtpRequestIn, db: Session = Depends(get_db)):
    """
    OTP জেনারেট করে (এই স্টাবে সরাসরি রেসপন্সে ফেরত দেওয়া হচ্ছে ডেভ-টেস্টিং সুবিধার
    জন্য -- প্রোডাকশনে এটা কখনো response-এ দেওয়া উচিত না, শুধু SMS/email queue-তে
    পাঠানো উচিত, দেখো services/notification_dispatch_service.py স্টাব)।
    """
    otp_code = f"{secrets.randbelow(1_000_000):06d}"

    otp = Otp(
        phone_or_email=payload.phone_or_email,
        otp_code_hash=hash_password(otp_code),
        purpose=payload.purpose,
        expires_at=_utcnow() + timedelta(minutes=OTP_EXPIRE_MINUTES),
        created_at=_utcnow(),
    )
    db.add(otp)
    db.commit()

    # TODO: SMS/email পাঠানোর সার্ভিস কল করো। OTP শুধু লোকাল ডেভে কনসোলে দেখা যায়, অন্য পরিবেশে লগে যায় না।
    if settings.APP_ENV == "local":
        print(f"[DEV ONLY] OTP for {payload.phone_or_email} ({payload.purpose}): {otp_code}")


@router.post("/otp/verify", response_model=TokenOut, dependencies=[Depends(rate_limit("otp-verify", 15, 600))])
def verify_otp(payload: OtpVerifyIn, request: Request, db: Session = Depends(get_db)):
    otp = db.scalar(
        select(Otp)
        .where(
            Otp.phone_or_email == payload.phone_or_email,
            Otp.purpose == payload.purpose,
            Otp.is_verified == False,  # noqa: E712
        )
        .order_by(Otp.id.desc())
    )
    if not otp:
        raise HTTPException(status_code=400, detail="কোনো বৈধ OTP পাওয়া যায়নি")
    if otp.expires_at < _utcnow():
        raise HTTPException(status_code=400, detail="OTP-এর মেয়াদ শেষ হয়ে গেছে")
    if otp.attempts >= OTP_MAX_ATTEMPTS:
        raise HTTPException(status_code=429, detail="সর্বোচ্চ চেষ্টার সীমা পার হয়ে গেছে")
    if not verify_password(payload.otp_code, otp.otp_code_hash):
        otp.attempts += 1
        db.commit()
        raise HTTPException(status_code=400, detail="ভুল OTP")

    otp.is_verified = True
    db.commit()

    # login purpose হলে সরাসরি টোকেন দিয়ে দাও (phone দিয়ে ইউজার খুঁজে)
    user = db.scalar(select(User).where(User.phone == payload.phone_or_email))
    if not user:
        raise HTTPException(status_code=404, detail="এই নাম্বারে কোনো অ্যাকাউন্ট পাওয়া যায়নি")

    if not user.is_active:
        raise HTTPException(status_code=403, detail="এই অ্যাকাউন্ট নিষ্ক্রিয় করা হয়েছে — সাপোর্টে যোগাযোগ করুন")
    tokens = svc.issue_tokens(db, user, user_agent=request.headers.get("user-agent"), ip=_client_ip(request))
    db.commit()
    return TokenOut(**tokens)


# ── Phase 4: রিফ্রেশ / লগআউট / সেশন / রিসেট / ইমেইল যাচাই ──


@router.post("/refresh", response_model=TokenOut, dependencies=[Depends(rate_limit("refresh", 60, 300))])
def refresh(payload: RefreshIn, request: Request, db: Session = Depends(get_db)):
    """রিফ্রেশ টোকেন ঘুরিয়ে নতুন access + refresh জোড়া দেয়। পুরোনোটি আর চলে না।"""
    return TokenOut(**svc.rotate(db, payload.refresh_token, user_agent=request.headers.get("user-agent"), ip=_client_ip(request)))


@router.post("/logout", status_code=204)
def logout(payload: RefreshIn, db: Session = Depends(get_db)):
    """এই ডিভাইসের সেশন বাতিল (টোকেন চিনতে না পারলেও 204 — ইডেমপোটেন্ট)।"""
    row = db.scalar(select(RefreshToken).where(RefreshToken.token_hash == svc._hash(payload.refresh_token)))
    if row:
        svc.revoke_family(db, row.family_id)
        db.commit()


@router.post("/logout-all", status_code=204)
def logout_all(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """সব ডিভাইস থেকে লগআউট — এখনকার access token-সহ সব সঙ্গে সঙ্গে বাতিল।"""
    svc.revoke_all(db, user)
    db.commit()


def _current_family(token: str | None) -> str | None:
    try:
        return decode_access_token(token).get("sid") if token else None
    except Exception:  # noqa: BLE001
        return None


@router.get("/sessions", response_model=list[SessionOut])
def list_sessions(
    user: User = Depends(get_current_user),
    token: str | None = Depends(oauth2_scheme),
    db: Session = Depends(get_db),
):
    now = _utcnow()
    rows = db.scalars(
        select(RefreshToken)
        .where(RefreshToken.user_id == user.id, RefreshToken.revoked_at.is_(None), RefreshToken.expires_at > now)
        .order_by(RefreshToken.id.desc())
    )
    current = _current_family(token)
    seen: dict[str, SessionOut] = {}
    first_seen: dict[str, datetime] = {}
    for r in rows:  # নতুন থেকে পুরোনো — প্রতি family-র সবচেয়ে নতুনটি
        first_seen[r.family_id] = r.created_at
        if r.family_id not in seen:
            seen[r.family_id] = SessionOut(
                family_id=r.family_id, device_label=r.device_label, ip_address=r.ip_address,
                created_at=r.created_at, last_used_at=r.last_used_at, is_current=r.family_id == current,
            )
    return list(seen.values())


@router.delete("/sessions/{family_id}", status_code=204)
def revoke_session(family_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    owned = db.scalar(select(RefreshToken.id).where(RefreshToken.family_id == family_id, RefreshToken.user_id == user.id).limit(1))
    if not owned:
        raise HTTPException(status_code=404, detail="সেশন পাওয়া যায়নি")
    svc.revoke_family(db, family_id)
    db.commit()


@router.post("/forgot-password", status_code=204, dependencies=[Depends(rate_limit("forgot", 5, 600))])
def forgot_password(payload: ForgotPasswordIn, background: BackgroundTasks, db: Session = Depends(get_db)):
    """ইমেইল থাকুক বা না থাকুক সবসময় 204 — কেউ যেন ইমেইল আছে কি না জানতে না পারে।"""
    user = db.scalar(select(User).where(User.email == payload.email))
    if user and user.is_active:
        mail = svc.reset_email(db, user)
        db.commit()
        background.add_task(send_email, *mail)


@router.post("/reset-password", status_code=204, dependencies=[Depends(rate_limit("reset", 10, 600))])
def reset_password(payload: ResetPasswordIn, db: Session = Depends(get_db)):
    user = svc.consume_link_token(db, payload.token, "password_reset")
    user.password_hash = hash_password(payload.new_password)
    svc.revoke_all(db, user)  # সব ডিভাইস থেকে লগআউট
    db.commit()


@router.post("/verify-email", status_code=204, dependencies=[Depends(rate_limit("verify", 20, 600))])
def verify_email(payload: VerifyEmailIn, db: Session = Depends(get_db)):
    user = svc.consume_link_token(db, payload.token, "email_verify")
    if user.email_verified_at is None:
        user.email_verified_at = _utcnow()
    db.commit()


@router.post("/verify-email/resend", status_code=204, dependencies=[Depends(rate_limit("verify-resend", 3, 600))])
def resend_verification(background: BackgroundTasks, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if user.email_verified_at is not None:
        raise HTTPException(status_code=400, detail="ইমেইল আগেই যাচাই হয়েছে")
    mail = svc.verification_email(db, user)
    db.commit()
    background.add_task(send_email, *mail)
