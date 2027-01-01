"""Module 9 — Puzzle তৈরি (অ্যাডমিন/এডিটোরিয়াল কনটেন্ট), Role: admin"""
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.crud import apply_update, ensure_unique, get_or_404
from app.api.deps import get_db
from app.models.engagement import Comment, Puzzle, UserPuzzleSession
from app.schemas.engagement import PuzzleCreate, PuzzleListOut, PuzzleUpdate

router = APIRouter()


@router.post("/puzzles", response_model=PuzzleListOut, status_code=status.HTTP_201_CREATED)
def create_puzzle(payload: PuzzleCreate, db: Session = Depends(get_db)):
    existing = db.scalar(select(Puzzle).where(Puzzle.slug == payload.slug))
    if existing:
        raise HTTPException(status_code=400, detail="এই slug দিয়ে পাজল আগে থেকেই আছে")

    if len(payload.questions) < 1:
        raise HTTPException(status_code=400, detail="অন্তত একটা প্রশ্ন থাকতে হবে")

    puzzle = Puzzle(
        title=payload.title,
        slug=payload.slug,
        type=payload.type,
        grid_data={"questions": [q.model_dump() for q in payload.questions]},
        difficulty_level=payload.difficulty_level,
        is_premium=payload.is_premium,
        estimated_minutes=payload.estimated_minutes,
    )
    db.add(puzzle)
    db.commit()
    db.refresh(puzzle)
    return puzzle


@router.get("/puzzles", response_model=list[PuzzleListOut])
def list_all_puzzles(db: Session = Depends(get_db)):
    return list(db.scalars(select(Puzzle)))


# ── Phase 3: Puzzle update/delete + Comment moderation ──


@router.get("/puzzles/{puzzle_id}")
def get_puzzle_admin(puzzle_id: int, db: Session = Depends(get_db)):
    """অ্যাডমিন ভিউ — সঠিক উত্তরসহ।"""
    p = get_or_404(db, Puzzle, puzzle_id, "পাজল পাওয়া যায়নি")
    return {
        "id": p.id, "title": p.title, "slug": p.slug, "type": p.type,
        "difficulty_level": p.difficulty_level, "is_premium": p.is_premium,
        "estimated_minutes": p.estimated_minutes, "is_active": p.is_active,
        "questions": (p.grid_data or {}).get("questions", []),
    }


@router.patch("/puzzles/{puzzle_id}", response_model=PuzzleListOut)
def update_puzzle(puzzle_id: int, payload: PuzzleUpdate, db: Session = Depends(get_db)):
    p = get_or_404(db, Puzzle, puzzle_id, "পাজল পাওয়া যায়নি")
    if payload.slug is not None:
        ensure_unique(db, Puzzle, "slug", payload.slug, p.id, "এই slug দিয়ে পাজল আগে থেকেই আছে")
    if payload.questions is not None:
        if not payload.questions:
            raise HTTPException(status_code=400, detail="অন্তত একটা প্রশ্ন থাকতে হবে")
        for q in payload.questions:
            if not 0 <= q.correct_index < len(q.options):
                raise HTTPException(status_code=400, detail="correct_index অপশনের সীমার বাইরে")
        p.grid_data = {"questions": [q.model_dump() for q in payload.questions]}
    apply_update(p, payload, skip={"questions"})
    db.commit()
    db.refresh(p)
    return p


@router.post("/puzzles/{puzzle_id}/publish", response_model=PuzzleListOut)
def publish_puzzle(puzzle_id: int, db: Session = Depends(get_db)):
    p = get_or_404(db, Puzzle, puzzle_id, "পাজল পাওয়া যায়নি")
    p.is_active = True
    db.commit()
    db.refresh(p)
    return p


@router.post("/puzzles/{puzzle_id}/unpublish", response_model=PuzzleListOut)
def unpublish_puzzle(puzzle_id: int, db: Session = Depends(get_db)):
    p = get_or_404(db, Puzzle, puzzle_id, "পাজল পাওয়া যায়নি")
    p.is_active = False
    db.commit()
    db.refresh(p)
    return p


@router.delete("/puzzles/{puzzle_id}", status_code=204)
def delete_puzzle(puzzle_id: int, db: Session = Depends(get_db)):
    p = get_or_404(db, Puzzle, puzzle_id, "পাজল পাওয়া যায়নি")
    for s in db.scalars(select(UserPuzzleSession).where(UserPuzzleSession.puzzle_id == p.id)):
        db.delete(s)
    db.delete(p)
    db.commit()


_COMMENT_STATUSES = {"approved", "pending", "hidden", "spam"}


def _comment_row(c: Comment) -> dict:
    return {
        "id": c.id, "article_id": c.article_id, "user_id": c.user_id, "body": c.body,
        "status": c.status, "created_at": c.created_at, "deleted_at": c.deleted_at,
        "up_votes": c.up_votes, "down_votes": c.down_votes,
    }


@router.get("/comments")
def list_comments_admin(
    status_filter: str | None = None, article_id: int | None = None,
    skip: int = 0, limit: int = 50, db: Session = Depends(get_db),
):
    stmt = select(Comment).where(Comment.deleted_at.is_(None))
    if status_filter:
        stmt = stmt.where(Comment.status == status_filter)
    if article_id is not None:
        stmt = stmt.where(Comment.article_id == article_id)
    rows = db.scalars(stmt.order_by(Comment.id.desc()).offset(max(skip, 0)).limit(min(max(limit, 1), 200)))
    return [_comment_row(c) for c in rows]


@router.post("/comments/{comment_id}/moderate")
def moderate_comment(comment_id: int, new_status: str, db: Session = Depends(get_db)):
    if new_status not in _COMMENT_STATUSES:
        raise HTTPException(status_code=400, detail="অবৈধ স্ট্যাটাস")
    c = get_or_404(db, Comment, comment_id, "মন্তব্য পাওয়া যায়নি")
    c.status = new_status
    db.commit()
    db.refresh(c)
    return _comment_row(c)


@router.delete("/comments/{comment_id}", status_code=204)
def delete_comment_admin(comment_id: int, db: Session = Depends(get_db)):
    from datetime import datetime, timezone
    c = get_or_404(db, Comment, comment_id, "মন্তব্য পাওয়া যায়নি")
    c.deleted_at = datetime.now(timezone.utc).replace(tzinfo=None)
    db.commit()
