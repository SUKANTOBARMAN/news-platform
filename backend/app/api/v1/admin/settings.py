"""Module 3 — Global UI, Pages & Settings, Role: admin"""
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.api.deps import get_db
from app.models.settings import Menu, MenuItem, Page, Setting
from app.schemas.settings import (
    MenuCreate, MenuItemCreate, MenuItemOut, MenuOut,
    PageCreate, PageOut, PageUpdate, SettingOut, SettingUpsertIn,
)

router = APIRouter()


# ── Settings (upsert প্যাটার্ন -- key থাকলে আপডেট, না থাকলে তৈরি) ──


@router.put("/settings", response_model=SettingOut)
def upsert_setting(payload: SettingUpsertIn, db: Session = Depends(get_db)):
    setting = db.scalar(select(Setting).where(Setting.key == payload.key))
    if setting:
        setting.value = payload.value
        setting.type = payload.type
        setting.group = payload.group
        setting.is_public = payload.is_public
    else:
        setting = Setting(**payload.model_dump())
        db.add(setting)

    db.commit()
    db.refresh(setting)
    return setting


@router.get("/settings", response_model=list[SettingOut])
def list_settings(group: str | None = None, db: Session = Depends(get_db)):
    stmt = select(Setting)
    if group:
        stmt = stmt.where(Setting.group == group)
    return list(db.scalars(stmt))


# ── Pages ──


@router.post("/pages", response_model=PageOut, status_code=status.HTTP_201_CREATED)
def create_page(payload: PageCreate, db: Session = Depends(get_db)):
    existing = db.scalar(select(Page).where(Page.slug == payload.slug))
    if existing:
        raise HTTPException(status_code=400, detail="এই slug দিয়ে পেজ আগে থেকেই আছে")

    page = Page(**payload.model_dump())
    db.add(page)
    db.commit()
    db.refresh(page)
    return page


@router.patch("/pages/{page_id}", response_model=PageOut)
def update_page(page_id: int, payload: PageUpdate, db: Session = Depends(get_db)):
    page = db.scalar(select(Page).where(Page.id == page_id))
    if not page:
        raise HTTPException(status_code=404, detail="পেজ পাওয়া যায়নি")

    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(page, field, value)

    db.commit()
    db.refresh(page)
    return page


# ── Menus & Menu Items ──


@router.post("/menus", response_model=MenuOut, status_code=status.HTTP_201_CREATED)
def create_menu(payload: MenuCreate, db: Session = Depends(get_db)):
    existing = db.scalar(select(Menu).where(Menu.slug == payload.slug))
    if existing:
        raise HTTPException(status_code=400, detail="এই slug দিয়ে মেনু আগে থেকেই আছে")

    menu = Menu(**payload.model_dump())
    db.add(menu)
    db.commit()
    db.refresh(menu)
    return menu


@router.post("/menus/{menu_id}/items", response_model=MenuItemOut, status_code=201)
def add_menu_item(menu_id: int, payload: MenuItemCreate, db: Session = Depends(get_db)):
    menu = db.scalar(select(Menu).where(Menu.id == menu_id))
    if not menu:
        raise HTTPException(status_code=404, detail="মেনু পাওয়া যায়নি")

    item = MenuItem(menu_id=menu_id, **payload.model_dump())
    db.add(item)
    db.commit()
    db.refresh(item)
    return item


@router.get("/menus/{slug}", response_model=MenuOut)
def get_menu_by_slug(slug: str, db: Session = Depends(get_db)):
    stmt = select(Menu).where(Menu.slug == slug).options(selectinload(Menu.items))
    menu = db.scalar(stmt)
    if not menu:
        raise HTTPException(status_code=404, detail="মেনু পাওয়া যায়নি")
    return menu