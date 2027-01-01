"""Module 3 — Global UI, Pages & Settings, Role: admin"""
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.api.crud import apply_update, ensure_unique, get_or_404, soft_delete
from app.api.deps import get_db
from app.models.settings import Menu, MenuItem, Page, Setting
from app.schemas.settings import (
    MenuCreate, MenuItemCreate, MenuItemOut, MenuItemUpdate, MenuOut, MenuReorderIn, MenuUpdate,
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


@router.get("/pages", response_model=list[PageOut])
def list_pages(db: Session = Depends(get_db)):
    """সব স্ট্যাটিক পেজ (সক্রিয় ও নিষ্ক্রিয় দুটোই), নতুন হালনাগাদ আগে।"""
    return list(db.scalars(select(Page).order_by(Page.updated_at.desc())))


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


# ── Phase 3: Settings/Pages/Menus — Read one / Update / Delete ──


@router.get("/settings/{key}", response_model=SettingOut)
def get_setting(key: str, db: Session = Depends(get_db)):
    s = db.scalar(select(Setting).where(Setting.key == key))
    if not s:
        raise HTTPException(status_code=404, detail="সেটিং পাওয়া যায়নি")
    return s


@router.delete("/settings/{key}", status_code=204)
def delete_setting(key: str, db: Session = Depends(get_db)):
    s = db.scalar(select(Setting).where(Setting.key == key))
    if not s:
        raise HTTPException(status_code=404, detail="সেটিং পাওয়া যায়নি")
    db.delete(s)
    db.commit()


@router.get("/pages/{page_id}", response_model=PageOut)
def get_page(page_id: int, db: Session = Depends(get_db)):
    return get_or_404(db, Page, page_id, "পেজ পাওয়া যায়নি")


@router.delete("/pages/{page_id}", status_code=204)
def delete_page(page_id: int, db: Session = Depends(get_db)):
    page = get_or_404(db, Page, page_id, "পেজ পাওয়া যায়নি")
    soft_delete(db, page, getattr(db, "info", {}).get("actor_id"))
    db.commit()


@router.get("/menus", response_model=list[MenuOut])
def list_menus(db: Session = Depends(get_db)):
    return list(db.scalars(select(Menu).options(selectinload(Menu.items)).order_by(Menu.id)))


@router.patch("/menus/{menu_id}", response_model=MenuOut)
def update_menu(menu_id: int, payload: MenuUpdate, db: Session = Depends(get_db)):
    menu = get_or_404(db, Menu, menu_id, "মেনু পাওয়া যায়নি")
    if payload.slug is not None:
        ensure_unique(db, Menu, "slug", payload.slug, menu.id, "এই slug দিয়ে মেনু আগে থেকেই আছে")
    apply_update(menu, payload)
    db.commit()
    db.refresh(menu)
    return menu


@router.delete("/menus/{menu_id}", status_code=204)
def delete_menu(menu_id: int, db: Session = Depends(get_db)):
    menu = get_or_404(db, Menu, menu_id, "মেনু পাওয়া যায়নি")
    for it in db.scalars(select(MenuItem).where(MenuItem.menu_id == menu.id).order_by(MenuItem.parent_id.desc())):
        db.delete(it)
    db.flush()
    db.delete(menu)
    db.commit()


def _menu_item(db: Session, menu_id: int, item_id: int) -> MenuItem:
    item = db.get(MenuItem, item_id)
    if not item or item.menu_id != menu_id:
        raise HTTPException(status_code=404, detail="মেনু আইটেম পাওয়া যায়নি")
    return item


@router.patch("/menus/{menu_id}/items/{item_id}", response_model=MenuItemOut)
def update_menu_item(menu_id: int, item_id: int, payload: MenuItemUpdate, db: Session = Depends(get_db)):
    item = _menu_item(db, menu_id, item_id)
    if payload.parent_id is not None:
        if payload.parent_id == item.id:
            raise HTTPException(status_code=400, detail="নিজেই নিজের প্যারেন্ট হতে পারে না")
        parent = db.get(MenuItem, payload.parent_id)
        if not parent or parent.menu_id != menu_id:
            raise HTTPException(status_code=404, detail="প্যারেন্ট আইটেম পাওয়া যায়নি")
    apply_update(item, payload)
    db.commit()
    db.refresh(item)
    return item


@router.delete("/menus/{menu_id}/items/{item_id}", status_code=204)
def delete_menu_item(menu_id: int, item_id: int, db: Session = Depends(get_db)):
    item = _menu_item(db, menu_id, item_id)
    # সন্তানদের এক ধাপ উপরে তুলে দিই — যাতে এতিম না হয়
    for child in db.scalars(select(MenuItem).where(MenuItem.parent_id == item.id)):
        child.parent_id = item.parent_id
    db.flush()
    db.delete(item)
    db.commit()


@router.post("/menus/{menu_id}/reorder", response_model=MenuOut)
def reorder_menu_items(menu_id: int, payload: MenuReorderIn, db: Session = Depends(get_db)):
    menu = get_or_404(db, Menu, menu_id, "মেনু পাওয়া যায়নি")
    items = {i.id: i for i in db.scalars(select(MenuItem).where(MenuItem.menu_id == menu.id))}
    for iid in payload.item_ids:
        if iid not in items:
            raise HTTPException(status_code=400, detail=f"আইটেম {iid} এই মেনুর নয়")
    for pos, iid in enumerate(payload.item_ids):
        items[iid].sort_order = pos
    db.commit()
    return db.scalar(select(Menu).where(Menu.id == menu_id).options(selectinload(Menu.items)))
