"""Module 9 — Puzzle (পাবলিক রিড, সঠিক উত্তর ছাড়া), Role: public"""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_db
from app.models.engagement import Puzzle
from app.schemas.engagement import PuzzleDetailOut, PuzzleListOut

router = APIRouter()


@router.get("/puzzles", response_model=list[PuzzleListOut])
def list_puzzles(db: Session = Depends(get_db)):
    return list(db.scalars(select(Puzzle).where(Puzzle.is_active == True)))  # noqa: E712


@router.get("/puzzles/{slug}", response_model=PuzzleDetailOut)
def get_puzzle(slug: str, db: Session = Depends(get_db)):
    """
    সততার নোট: grid_data-তে correct_index সহ পূর্ণ প্রশ্ন-উত্তর সংরক্ষিত থাকে,
    কিন্তু response schema (PuzzleDetailOut → PuzzleQuestionPublicOut) থেকে
    correct_index বাদ দেওয়া হয়েছে -- তাই ব্রাউজারের network tab-এও উত্তর
    দেখা যাবে না। এটাই models/engagement.py-এর "anti-cheat" নোটের বাস্তবায়ন,
    যদিও পুরো hashing পদ্ধতি (মূল ব্লুপ্রিন্টে বলা) এখানে সরলীকৃত।
    """
    puzzle = db.scalar(select(Puzzle).where(Puzzle.slug == slug, Puzzle.is_active == True))  # noqa: E712
    if not puzzle:
        raise HTTPException(status_code=404, detail="পাজল পাওয়া যায়নি")

    questions = [
        {"question": q["question"], "options": q["options"]}
        for q in puzzle.grid_data.get("questions", [])
    ]
    return {
        "id": puzzle.id,
        "title": puzzle.title,
        "slug": puzzle.slug,
        "type": puzzle.type,
        "difficulty_level": puzzle.difficulty_level,
        "is_premium": puzzle.is_premium,
        "estimated_minutes": puzzle.estimated_minutes,
        "questions": questions,
    }