"""Module 3 — Global UI, Pages & Settings schema"""
from pydantic import BaseModel


class SettingUpsertIn(BaseModel):
    key: str
    value: str | None = None
    type: str = "string"
    group: str = "general"
    is_public: bool = False


class SettingOut(BaseModel):
    model_config = {"from_attributes": True}
    id: int
    key: str
    value: str | None = None
    type: str
    group: str
    is_public: bool


class PageCreate(BaseModel):
    title: str
    slug: str
    content: dict
    meta_title: str | None = None
    meta_description: str | None = None


class PageUpdate(BaseModel):
    title: str | None = None
    content: dict | None = None
    meta_title: str | None = None
    meta_description: str | None = None
    is_active: bool | None = None


class PageOut(BaseModel):
    model_config = {"from_attributes": True}
    id: int
    title: str
    slug: str
    content: dict
    meta_title: str | None = None
    meta_description: str | None = None
    is_active: bool


class MenuItemCreate(BaseModel):
    label: str
    url: str | None = None
    parent_id: int | None = None
    sort_order: int = 0


class MenuItemOut(BaseModel):
    model_config = {"from_attributes": True}
    id: int
    is_active: bool = True
    label: str
    url: str | None = None
    parent_id: int | None = None
    sort_order: int


class MenuCreate(BaseModel):
    name: str
    slug: str
    locale: str = "bn"


class MenuOut(BaseModel):
    model_config = {"from_attributes": True}
    id: int
    name: str
    slug: str
    locale: str
    is_active: bool = True
    items: list[MenuItemOut] = []

class MenuUpdate(BaseModel):
    name: str | None = None
    slug: str | None = None
    locale: str | None = None
    is_active: bool | None = None


class MenuItemUpdate(BaseModel):
    label: str | None = None
    url: str | None = None
    parent_id: int | None = None
    sort_order: int | None = None
    is_active: bool | None = None


class MenuReorderIn(BaseModel):
    item_ids: list[int]  # নতুন ক্রম অনুযায়ী
