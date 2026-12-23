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
    items: list[MenuItemOut] = []