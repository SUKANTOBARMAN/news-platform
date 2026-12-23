"""Module 9 — Reader Engagement schema"""
from datetime import datetime

from pydantic import BaseModel


class CommentCreate(BaseModel):
    article_id: int
    parent_id: int | None = None
    body: str


class CommentOut(BaseModel):
    model_config = {"from_attributes": True}
    id: int
    article_id: int
    user_id: int
    parent_id: int | None = None
    body: str
    status: str
    up_votes: int
    down_votes: int
    created_at: datetime


class ArticleReactionIn(BaseModel):
    reaction_type: str  # like, love, insightful, angry, sad, wow


class BookmarkCreate(BaseModel):
    article_id: int
    folder_name: str = "default"
    note: str | None = None


class BookmarkOut(BaseModel):
    model_config = {"from_attributes": True}
    id: int
    article_id: int
    folder_name: str
    note: str | None = None
    created_at: datetime


class FollowIn(BaseModel):
    followable_id: int
    followable_type: str  # User, Category, Topic  


class FollowingOut(BaseModel):
    model_config = {"from_attributes": True}
    id: int
    followable_id: int
    followable_type: str
    created_at: datetime
    name: str | None = None
    slug: str | None = None    

class PuzzleQuestionIn(BaseModel):
    question: str
    options: list[str]
    correct_index: int


class PuzzleCreate(BaseModel):
    title: str
    slug: str
    type: str = "quiz"
    questions: list[PuzzleQuestionIn]
    difficulty_level: str = "medium"
    is_premium: bool = False
    estimated_minutes: int | None = None


class PuzzleListOut(BaseModel):
    model_config = {"from_attributes": True}
    id: int
    title: str
    slug: str
    type: str
    difficulty_level: str
    is_premium: bool
    estimated_minutes: int | None = None


class PuzzleQuestionPublicOut(BaseModel):
    """সঠিক উত্তর (correct_index) বাদ দিয়ে -- পাবলিক ভিউতে answer leak করা যাবে না।"""
    question: str
    options: list[str]


class PuzzleDetailOut(PuzzleListOut):
    questions: list[PuzzleQuestionPublicOut]


class PuzzleAnswerIn(BaseModel):
    answers: list[int]  # প্রতিটা প্রশ্নের জন্য বেছে নেওয়া option index, ক্রমানুসারে


class PuzzleSessionOut(BaseModel):
    model_config = {"from_attributes": True}
    id: int
    puzzle_id: int
    is_completed: bool
    score: int | None = None
    completed_at: datetime | None = None