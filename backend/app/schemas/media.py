"""Module 4 — Digital Asset Management schema"""
from datetime import datetime

from pydantic import BaseModel


class MediaAssetOut(BaseModel):
    model_config = {"from_attributes": True}
    id: int
    uploader_id: int
    original_filename: str
    file_path: str
    mime_type: str
    file_size: int
    width: int | None = None
    height: int | None = None
    alt_text: str | None = None
    caption: str | None = None
    status: str
    created_at: datetime
    focal_x: float
    focal_y: float
    variants: dict[str, str] | None = None


class MediaAssetUpdate(BaseModel):
    alt_text: str | None = None
    caption: str | None = None
    
class FocalPointUpdateIn(BaseModel):
    focal_x: float
    focal_y: float