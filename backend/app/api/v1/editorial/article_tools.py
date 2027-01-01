"""আর্টিকেলের সহায়ক টুল: বিকল্প শিরোনাম, Word এক্সপোর্ট।"""
import re
from urllib.parse import quote

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import Response
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_db
from app.api.v1.editorial.articles import _can_edit, _load_editable
from app.models.article import Article, ArticleAuthor
from app.models.user import User
from app.services.export_docx import build_docx
from app.services import headline_test as ht

router = APIRouter()
MAX_VARIANTS = 8


def _readable(db: Session, article_id: int, user: User) -> Article:
    article = db.get(Article, article_id)
    if not article:
        raise HTTPException(404, "আর্টিকেল পাওয়া যায়নি")
    if not (user.has_permission("articles.review") or _can_edit(db, article, user)):
        raise HTTPException(403, "এই আর্টিকেল দেখার অনুমতি নেই")
    return article


class VariantsIn(BaseModel):
    items: list[str] = Field(default_factory=list, max_length=MAX_VARIANTS)


class PromoteIn(BaseModel):
    text: str = Field(min_length=1, max_length=500)


def _clean(items: list[str], headline: str) -> list[str]:
    out: list[str] = []
    for t in items:
        t = re.sub(r"\s+", " ", (t or "")).strip()[:300]
        if t and t != headline and t not in out:
            out.append(t)
    return out[:MAX_VARIANTS]


@router.get("/{article_id}/headline-variants")
def get_variants(article_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    a = _readable(db, article_id, user)
    return {"headline": a.headline, "items": a.headline_variants or []}


@router.put("/{article_id}/headline-variants")
def put_variants(article_id: int, payload: VariantsIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    a = _load_editable(db, article_id, user)
    a.headline_variants = _clean(payload.items, a.headline)
    db.commit()
    return {"headline": a.headline, "items": a.headline_variants}


@router.post("/{article_id}/headline-variants/promote")
def promote_variant(article_id: int, payload: PromoteIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """বাছাই করা বিকল্পটি মূল শিরোনাম হয়; পুরনো শিরোনাম বিকল্প-তালিকায় চলে যায়।"""
    a = _load_editable(db, article_id, user)
    new = re.sub(r"\s+", " ", payload.text).strip()[:500]
    old = a.headline
    if new != old:
        a.headline = new
        a.headline_variants = _clean([old] + [x for x in (a.headline_variants or []) if x != new], new)
        db.commit()
    return {"headline": a.headline, "items": a.headline_variants or []}


class TestStartIn(BaseModel):
    variants: list[str] = Field(min_length=1, max_length=3)
    min_impressions: int = Field(500, ge=50, le=100000)


class TestStopIn(BaseModel):
    winner_key: str | None = Field(None, max_length=2)
    apply: bool = False


def _test_guard(db: Session, article_id: int, user: User) -> Article:
    """পাঠকের ওপর পরীক্ষা চালানো/থামানো সম্পাদকীয় সিদ্ধান্ত — রিভিউ/এডিট-এনি অনুমতি লাগে।"""
    a = db.get(Article, article_id)
    if not a:
        raise HTTPException(404, "আর্টিকেল পাওয়া যায়নি")
    if not (user.has_permission("articles.review") or user.has_permission("articles.edit_any")):
        raise HTTPException(403, "A/B পরীক্ষা চালাতে এডিটরের অনুমতি লাগবে")
    return a


@router.get("/{article_id}/headline-test")
def get_headline_test(article_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    a = _readable(db, article_id, user)
    exp = ht.get_latest(db, a.id)
    return {"test": ht.analyze(db, exp) if exp else None, "article_status": a.status}


@router.post("/{article_id}/headline-test", status_code=201)
def start_headline_test(article_id: int, payload: TestStartIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    a = _test_guard(db, article_id, user)
    if a.status != "published":
        raise HTTPException(400, "A/B পরীক্ষা শুধু প্রকাশিত লেখায় চলে (পাঠক দরকার)")
    if ht.get_running(db, a.id):
        raise HTTPException(409, "এই লেখায় একটি পরীক্ষা আগে থেকেই চলছে")
    try:
        exp = ht.start(db, a, payload.variants, user.id, payload.min_impressions)
    except ValueError as e:
        raise HTTPException(400, str(e))
    return {"test": ht.analyze(db, exp)}


@router.post("/{article_id}/headline-test/stop")
def stop_headline_test(article_id: int, payload: TestStopIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    a = _test_guard(db, article_id, user)
    exp = ht.get_running(db, a.id)
    if not exp:
        raise HTTPException(404, "চলমান কোনো পরীক্ষা নেই")
    if payload.apply and not payload.winner_key:
        raise HTTPException(400, "প্রয়োগ করতে বিজয়ী বিকল্প বাছুন")
    try:
        a = ht.stop(db, exp, payload.winner_key, payload.apply)
    except ValueError as e:
        raise HTTPException(400, str(e))
    return {"test": ht.analyze(db, exp), "headline": a.headline if a else None}


@router.get("/{article_id}/export.docx")
def export_docx(article_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    a = _readable(db, article_id, user)
    names = [f"{u.first_name} {u.last_name}".strip() for u in db.scalars(
        select(User).join(ArticleAuthor, ArticleAuthor.user_id == User.id).where(ArticleAuthor.article_id == a.id))]
    byline = a.custom_byline or ", ".join(names)
    data = build_docx(a, byline)
    fname = quote((re.sub(r'[\\/:*?"<>|]+', " ", a.headline or "article").strip()[:60] or "article") + ".docx")
    return Response(
        content=data,
        media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        headers={"Content-Disposition": f"attachment; filename*=UTF-8''{fname}", "Cache-Control": "private, no-store"},
    )
