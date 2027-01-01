from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_db
from app.core.config import settings
from app.core.ratelimit import rate_limit
from app.models.article import Article
from app.models.user import User
from app.services import ai_assist, richtext

router = APIRouter()


class AssistIn(BaseModel):
    action: Literal["summarize", "headlines", "tags", "proofread", "simplify"]
    article_id: int | None = None
    text: str | None = Field(default=None, max_length=200_000)


@router.get("/status")
def ai_status(_: User = Depends(get_current_user)):
    return {"enabled": bool(settings.AI_ASSIST_ENABLED and settings.ANTHROPIC_API_KEY)}


@router.post("/assist", dependencies=[Depends(rate_limit("ai-assist", 30, 300))])
def assist(payload: AssistIn, _: User = Depends(get_current_user), db: Session = Depends(get_db)):
    text = payload.text or ""
    if not text and payload.article_id:
        a = db.scalar(select(Article).where(Article.id == payload.article_id))
        if not a:
            raise HTTPException(status_code=404, detail="আর্টিকেল পাওয়া যায়নি")
        text = richtext.extract_text(a.rich_content)
    if len(text.strip()) < 30:
        raise HTTPException(status_code=400, detail="লেখা খুব ছোট — আগে কিছু লিখুন")
    try:
        return ai_assist.run(payload.action, text)
    except ai_assist.AIUnavailable:
        raise HTTPException(status_code=503, detail="AI সহায়তা চালু নেই (সার্ভারে কনফিগার করা হয়নি)")
    except ai_assist.AIFailed as e:
        raise HTTPException(status_code=502, detail=str(e))
