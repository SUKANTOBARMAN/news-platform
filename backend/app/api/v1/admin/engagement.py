"""Module 9 — Puzzle তৈরি (অ্যাডমিন/এডিটোরিয়াল কনটেন্ট), Role: admin"""
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_db
from app.models.engagement import Puzzle
from app.schemas.engagement import PuzzleCreate, PuzzleListOut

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