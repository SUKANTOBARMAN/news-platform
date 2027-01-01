"""সোশ্যাল/মিডিয়া এমবেড: লিংক চিনে প্রিভিউ-তথ্য আনা (সার্ভার-সাইড; চাবি ব্রাউজারে যায় না)।"""
from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field

from app.api.deps import get_current_user
from app.models.user import User
from app.services import oembed

router = APIRouter()


class ResolveIn(BaseModel):
    url: str = Field(min_length=8, max_length=2048)


@router.post("/resolve")
def resolve_embed(payload: ResolveIn, user: User = Depends(get_current_user)):
    # ব্লকিং HTTP — FastAPI sync এন্ডপয়েন্ট থ্রেড-পুলে চলে
    return oembed.resolve(payload.url)
