"""বানান-পরীক্ষার ব্যতিক্রম অভিধান (সবার জন্য এক): নতুন শব্দ যোগ করতে editorial.access, মুছতে articles.review।"""
import re

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_db
from app.models.newsroom import SpellingWord
from app.models.user import User

router = APIRouter()
_BN = re.compile(r"^[\u0980-\u09FF\u200c\u200d]{2,60}$")


class WordIn(BaseModel):
    word: str


@router.get("/words")
def list_words(db: Session = Depends(get_db)):
    return [{"id": w.id, "word": w.word} for w in db.scalars(select(SpellingWord).order_by(SpellingWord.word))]


@router.post("/words", status_code=status.HTTP_201_CREATED)
def add_word(payload: WordIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    w = payload.word.strip()
    if not _BN.match(w):
        raise HTTPException(400, "শব্দটি শুধু বাংলা অক্ষরে (২–৬০ অক্ষর) হতে হবে")
    ex = db.scalar(select(SpellingWord).where(SpellingWord.word == w))
    if ex:
        return {"id": ex.id, "word": ex.word}
    row = SpellingWord(word=w, created_by=user.id)
    db.add(row)
    db.commit()
    return {"id": row.id, "word": row.word}


@router.delete("/words/{word_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_word(word_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if not user.has_permission("articles.review"):
        raise HTTPException(403, "শব্দ মুছতে এডিটরের অনুমতি লাগবে")
    row = db.get(SpellingWord, word_id)
    if row:
        db.delete(row)
        db.commit()
