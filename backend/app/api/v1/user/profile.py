"""
Module 2 — Identity & Access Management (profile অংশ, সম্পূর্ণ)
Role: user (লগইন করা সাবস্ক্রাইবার/পাঠকের নিজের ডেটা নিয়ে কাজ)
"""
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.crud import apply_update
from app.api.deps import get_current_user, get_db
from app.core.security import hash_password, verify_password
from app.services import auth_service as svc
from app.models.user import User, UserDevice
from app.schemas.user import (
    ChangePasswordIn, DeviceUpdate, ProfileUpdate, TokenOut, UserDeviceCreate, UserDeviceOut, UserOut,
)

router = APIRouter()


def _utcnow() -> datetime:
    """Naive UTC datetime -- দেখো auth.py-এর একই নামের হেল্পারের কমেন্ট।"""
    return datetime.now(timezone.utc).replace(tzinfo=None)


@router.get("/me", response_model=UserOut)
def get_my_profile(current_user: User = Depends(get_current_user)):
    """
    get_current_user() টোকেন থেকে ইউজার বের করে -- তাই কেউ অন্য কারো id দিয়ে
    প্রোফাইল দেখতে পারবে না (আগের ভার্সনে যে authorization সমস্যা ছিল সেটা এখন ঠিক)।
    """
    return current_user


@router.get("/devices", response_model=list[UserDeviceOut])
def list_my_devices(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return list(
        db.scalars(select(UserDevice).where(UserDevice.user_id == current_user.id))
    )


@router.post("/devices", response_model=UserDeviceOut, status_code=201)
def register_device(
    payload: UserDeviceCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    existing = db.scalar(
        select(UserDevice).where(
            UserDevice.user_id == current_user.id,
            UserDevice.device_fingerprint == payload.device_fingerprint,
        )
    )
    if existing:
        existing.fcm_token = payload.fcm_token
        existing.last_active_at = _utcnow()
        db.commit()
        db.refresh(existing)
        return existing

    device = UserDevice(
        user_id=current_user.id,
        device_fingerprint=payload.device_fingerprint,
        platform=payload.platform,
        fcm_token=payload.fcm_token,
        last_active_at=_utcnow(),
    )
    db.add(device)
    db.commit()
    db.refresh(device)
    return device


# TODO: update profile (PATCH /me), preferred_locale বদলানো, device delete ইত্যাদি

@router.patch("/me", response_model=UserOut)
def update_my_profile(
    payload: ProfileUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """নিজের নাম/ফোন/ভাষা বদলানো। ইমেইল ও রোল এখান থেকে বদলায় না।"""
    if payload.phone:
        clash = db.scalar(select(User.id).where(User.phone == payload.phone, User.id != current_user.id))
        if clash:
            raise HTTPException(status_code=400, detail="এই ফোন নম্বর অন্য অ্যাকাউন্টে ব্যবহৃত")
    apply_update(current_user, payload)
    db.commit()
    db.refresh(current_user)
    return current_user


@router.post("/me/change-password", response_model=TokenOut)
def change_my_password(
    payload: ChangePasswordIn,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not current_user.password_hash or not verify_password(payload.current_password, current_user.password_hash):
        raise HTTPException(status_code=400, detail="বর্তমান পাসওয়ার্ড সঠিক নয়")
    if payload.current_password == payload.new_password:
        raise HTTPException(status_code=400, detail="নতুন পাসওয়ার্ড আগেরটির মতো হতে পারে না")
    current_user.password_hash = hash_password(payload.new_password)
    # অন্য সব ডিভাইস লগআউট; এই ডিভাইসের জন্য নতুন টোকেন ফেরত
    svc.revoke_all(db, current_user)
    tokens = svc.issue_tokens(db, current_user, user_agent=request.headers.get("user-agent"),
                              ip=request.client.host if request.client else None)
    db.commit()
    return TokenOut(**tokens)


def _my_device(db: Session, user: User, device_id: int) -> UserDevice:
    d = db.get(UserDevice, device_id)
    if not d or d.user_id != user.id:
        raise HTTPException(status_code=404, detail="ডিভাইস পাওয়া যায়নি")
    return d


@router.patch("/devices/{device_id}", response_model=UserDeviceOut)
def update_my_device(
    device_id: int,
    payload: DeviceUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    d = _my_device(db, current_user, device_id)
    apply_update(d, payload)
    db.commit()
    db.refresh(d)
    return d


@router.delete("/devices/{device_id}", status_code=204)
def delete_my_device(
    device_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    d = _my_device(db, current_user, device_id)
    db.delete(d)
    db.commit()
