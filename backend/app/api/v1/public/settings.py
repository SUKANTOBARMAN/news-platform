"""Module 3 — পাবলিক রিড (শুধু is_public সেটিং, active পেজ/মেনু), Role: public"""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.api.deps import get_db
from app.models.settings import Menu, Page, Setting
from app.schemas.settings import MenuOut, PageOut, SettingOut

router = APIRouter()


@router.get("/", response_model=list[SettingOut])
def list_public_settings(db: Session = Depends(get_db)):
    """ফ্রন্টএন্ড বুট-টাইমে site_name, logo ইত্যাদি পাবলিক সেটিং আনতে ব্যবহার হয়।"""
    return list(db.scalars(select(Setting).where(Setting.is_public == True)))  # noqa: E712


@router.get("/pages/{slug}", response_model=PageOut)
def get_page(slug: str, db: Session = Depends(get_db)):
    page = db.scalar(select(Page).where(Page.slug == slug, Page.is_active == True))  # noqa: E712
    if not page:
        raise HTTPException(status_code=404, detail="পেজ পাওয়া যায়নি")
    return page


@router.get("/menus/{slug}", response_model=MenuOut)
def get_menu(slug: str, db: Session = Depends(get_db)):
    stmt = select(Menu).where(Menu.slug == slug, Menu.is_active == True).options(selectinload(Menu.items))  # noqa: E712
    menu = db.scalar(stmt)
    if not menu:
        raise HTTPException(status_code=404, detail="মেনু পাওয়া যায়নি")
    return menu