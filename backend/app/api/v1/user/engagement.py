"""
Module 9 — Reader Engagement & Gamification (মূল অংশ)
Role: user (লগইন করা সাবস্ক্রাইবার/পাঠকের নিজের অ্যাকশন)
"""
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_db
from app.models.article import Article
from app.models.user import User
from app.models.engagement import ArticleReaction, Bookmark, Comment, Following, Puzzle, UserPuzzleSession
from app.schemas.engagement import (
    CommentUpdate,
    ArticleReactionIn,
    BookmarkCreate,
    BookmarkArticleOut,
    BookmarkOut,
    CommentCreate,
    CommentOut,
    FollowIn,
    FollowingOut,
    PuzzleAnswerIn,
    PuzzleSessionOut,
)

from app.models.compliance import OfflineDownload, SeoMetadata
from app.models.media import MediaAsset
from app.schemas.compliance import OfflineDownloadCreateIn, OfflineDownloadOut
from app.models.institution import Institution
from app.models.taxonomy import Category, Topic


router = APIRouter()


def _utcnow() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


# ── Comments ──


@router.post("/comments", response_model=CommentOut, status_code=201)
def create_comment(
    payload: CommentCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    article = db.scalar(select(Article).where(Article.id == payload.article_id))
    if not article:
        raise HTTPException(status_code=404, detail="আর্টিকেল পাওয়া যায়নি")

    parent = None
    if payload.parent_id:
        parent = db.scalar(select(Comment).where(Comment.id == payload.parent_id))
        if not parent:
            raise HTTPException(status_code=404, detail="প্যারেন্ট কমেন্ট পাওয়া যায়নি")

    comment = Comment(
        article_id=payload.article_id,
        user_id=current_user.id,
        parent_id=payload.parent_id,
        body=payload.body,
    )
    db.add(comment)
    db.flush()

    comment.materialized_path = (
        f"{parent.materialized_path}{comment.id}/" if parent else f"/{comment.id}/"
    )
    article.comment_count += 1
    db.commit()
    db.refresh(comment)
    return comment


@router.delete("/comments/{comment_id}", status_code=204)
def delete_comment(
    comment_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """soft-delete -- thread structure ভাঙে না (দেখো Module 9 নোট)।"""
    comment = db.scalar(select(Comment).where(Comment.id == comment_id))
    if not comment:
        raise HTTPException(status_code=404, detail="কমেন্ট পাওয়া যায়নি")
    if comment.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="শুধু নিজের কমেন্ট ডিলিট করা যায়")

    comment.deleted_at = _utcnow()
    db.commit()


# ── Article Reactions ──


@router.post("/articles/{article_id}/reactions", status_code=201)
def add_reaction(
    article_id: int,
    payload: ArticleReactionIn,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    existing = db.scalar(
        select(ArticleReaction).where(
            ArticleReaction.article_id == article_id,
            ArticleReaction.user_id == current_user.id,
        )
    )
    if existing:
        existing.reaction_type = payload.reaction_type
        db.commit()
        return {"updated": True}

    db.add(
        ArticleReaction(
            article_id=article_id,
            user_id=current_user.id,
            reaction_type=payload.reaction_type,
            created_at=_utcnow(),
        )
    )
    db.commit()
    return {"created": True}


@router.delete("/articles/{article_id}/reactions", status_code=204)
def remove_reaction(
    article_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    existing = db.scalar(
        select(ArticleReaction).where(
            ArticleReaction.article_id == article_id,
            ArticleReaction.user_id == current_user.id,
        )
    )
    if existing:
        db.delete(existing)
        db.commit()


# ── Bookmarks ──


def _with_articles(db: Session, bookmarks: list[Bookmark]) -> list[BookmarkOut]:
    """প্রতিটা বুকমার্কের সাথে আর্টিকেলের শিরোনাম, slug ও ছবি জুড়ে দেয় (N+1 ছাড়াই)।"""
    article_ids = [b.article_id for b in bookmarks]
    articles = (
        {a.id: a for a in db.scalars(select(Article).where(Article.id.in_(article_ids)))}
        if article_ids
        else {}
    )
    seo_rows = (
        list(db.scalars(select(SeoMetadata).where(SeoMetadata.seoable_type == "Article", SeoMetadata.seoable_id.in_(article_ids))))
        if article_ids
        else []
    )
    asset_ids = [s.featured_image_asset_id for s in seo_rows if s.featured_image_asset_id]
    assets = {a.id: a for a in db.scalars(select(MediaAsset).where(MediaAsset.id.in_(asset_ids)))} if asset_ids else {}
    image_by_article = {
        s.seoable_id: f"/{assets[s.featured_image_asset_id].file_path}"
        for s in seo_rows
        if s.featured_image_asset_id in assets
    }

    result: list[BookmarkOut] = []
    for b in bookmarks:
        out = BookmarkOut.model_validate(b)
        a = articles.get(b.article_id)
        if a:
            out.article = BookmarkArticleOut(
                id=a.id,
                headline=a.headline,
                slug=a.slug,
                kicker=a.kicker,
                primary_category_id=a.primary_category_id,
                featured_image_url=image_by_article.get(a.id),
            )
        result.append(out)
    return result


@router.post("/bookmarks", response_model=BookmarkOut, status_code=201)
def add_bookmark(
    payload: BookmarkCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    existing = db.scalar(
        select(Bookmark).where(
            Bookmark.user_id == current_user.id, Bookmark.article_id == payload.article_id
        )
    )
    if existing:
        raise HTTPException(status_code=400, detail="আর্টিকেলটি ইতিমধ্যে বুকমার্ক করা আছে")

    bookmark = Bookmark(user_id=current_user.id, **payload.model_dump())
    db.add(bookmark)
    db.commit()
    db.refresh(bookmark)
    return bookmark


@router.get("/bookmarks", response_model=list[BookmarkOut])
def list_bookmarks(
    folder_name: str | None = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    stmt = select(Bookmark).where(Bookmark.user_id == current_user.id)
    if folder_name:
        stmt = stmt.where(Bookmark.folder_name == folder_name)
    stmt = stmt.order_by(Bookmark.created_at.desc())
    bookmarks = list(db.scalars(stmt))
    return _with_articles(db, bookmarks)


@router.delete("/bookmarks/{article_id}", status_code=204)
def remove_bookmark(
    article_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    existing = db.scalar(
        select(Bookmark).where(
            Bookmark.user_id == current_user.id, Bookmark.article_id == article_id
        )
    )
    if existing:
        db.delete(existing)
        db.commit()


# ── Following ──


@router.post("/follow", status_code=201)
def follow(
    payload: FollowIn,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    existing = db.scalar(
        select(Following).where(
            Following.user_id == current_user.id,
            Following.followable_type == payload.followable_type,
            Following.followable_id == payload.followable_id,
        )
    )
    if existing:
        return {"already_following": True}

    db.add(
        Following(
            user_id=current_user.id,
            followable_type=payload.followable_type,
            followable_id=payload.followable_id,
            created_at=_utcnow(),
        )
    )
    db.commit()
    return {"followed": True}


@router.delete("/follow/{followable_type}/{followable_id}", status_code=204)
def unfollow(
    followable_type: str,
    followable_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    existing = db.scalar(
        select(Following).where(
            Following.user_id == current_user.id,
            Following.followable_type == followable_type,
            Following.followable_id == followable_id,
        )
    )
    if existing:
        db.delete(existing)
        db.commit()


@router.get("/following", response_model=list[FollowingOut])
def list_my_followings(
    followable_type: str | None = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    stmt = select(Following).where(Following.user_id == current_user.id)
    if followable_type:
        stmt = stmt.where(Following.followable_type == followable_type)
    rows = list(db.scalars(stmt))

    ids: dict[str, list[int]] = {}
    for r in rows:
        ids.setdefault(r.followable_type.lower(), []).append(r.followable_id)

    names: dict[tuple[str, int], dict[str, str | None]] = {}

    if ids.get("category"):
        for c in db.scalars(select(Category).where(Category.id.in_(ids["category"]))):
            names[("category", c.id)] = {"name": c.name, "slug": c.slug}
    if ids.get("topic"):
        for t in db.scalars(select(Topic).where(Topic.id.in_(ids["topic"]))):
            names[("topic", t.id)] = {"name": t.name, "slug": t.slug}
    if ids.get("user") or ids.get("author"):
        user_ids = ids.get("user", []) + ids.get("author", [])
        for u in db.scalars(select(User).where(User.id.in_(user_ids))):
            full_name = f"{u.first_name or ''} {u.last_name or ''}".strip()
            names[("user", u.id)] = {"name": full_name or u.email, "slug": str(u.id)}
            names[("author", u.id)] = {"name": full_name or u.email, "slug": str(u.id)}
    if ids.get("institution"):
        for inst in db.scalars(select(Institution).where(Institution.id.in_(ids["institution"]))):
            names[("institution", inst.id)] = {"name": inst.name, "slug": inst.slug}

    for r in rows:
        key = (r.followable_type.lower(), r.followable_id)
        info = names.get(key, {"name": f"#{r.followable_id}", "slug": None})
        r.name = info["name"]
        r.slug = info["slug"]

    return rows


@router.get("/following/check")
def check_following(
    followable_type: str,
    followable_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    existing = db.scalar(
        select(Following).where(
            Following.user_id == current_user.id,
            Following.followable_type == followable_type,
            Following.followable_id == followable_id,
        )
    )
    return {"is_following": existing is not None}   


# ── Puzzles ──


@router.post("/puzzles/{puzzle_id}/submit", response_model=PuzzleSessionOut)
def submit_puzzle_answers(
    puzzle_id: int,
    payload: PuzzleAnswerIn,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    দেখো Query নোট-এর "correct_index সার্ভার-সাইডে চেক করা" প্যাটার্ন -- উত্তর
    কখনো ক্লায়েন্ট থেকে বিশ্বাস করা হয় না, শুধু option index পাঠানো হয়,
    সঠিক কিনা যাচাই এখানেই হয়।
    """
    puzzle = db.scalar(select(Puzzle).where(Puzzle.id == puzzle_id))
    if not puzzle:
        raise HTTPException(status_code=404, detail="পাজল পাওয়া যায়নি")

    questions = puzzle.grid_data.get("questions", [])
    if len(payload.answers) != len(questions):
        raise HTTPException(status_code=400, detail="সব প্রশ্নের উত্তর দেওয়া হয়নি")

    correct_count = sum(
        1 for ans, q in zip(payload.answers, questions) if ans == q["correct_index"]
    )
    score = round((correct_count / len(questions)) * 100) if questions else 0

    existing_session = db.scalar(
        select(UserPuzzleSession).where(
            UserPuzzleSession.user_id == current_user.id,
            UserPuzzleSession.puzzle_id == puzzle_id,
        )
    )

    if existing_session:
        existing_session.score = score
        existing_session.is_completed = True
        existing_session.completed_at = _utcnow()
        session = existing_session
    else:
        session = UserPuzzleSession(
            user_id=current_user.id,
            puzzle_id=puzzle_id,
            score=score,
            is_completed=True,
            completed_at=_utcnow(),
        )
        db.add(session)

    db.commit()
    db.refresh(session)
    return session


@router.get("/puzzles/my-sessions", response_model=list[PuzzleSessionOut])
def list_my_puzzle_sessions(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    stmt = select(UserPuzzleSession).where(UserPuzzleSession.user_id == current_user.id)
    return list(db.scalars(stmt))


# ── Offline Downloads ──


@router.post("/downloads", response_model=OfflineDownloadOut, status_code=201)
def register_offline_download(
    payload: OfflineDownloadCreateIn,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not payload.article_id and not payload.podcast_episode_id:
        raise HTTPException(status_code=400, detail="article_id অথবা podcast_episode_id দিতে হবে")

    download = OfflineDownload(
        user_id=current_user.id,
        article_id=payload.article_id,
        podcast_episode_id=payload.podcast_episode_id,
        expires_at=_utcnow() + timedelta(days=30),
        # প্রিমিয়াম অফলাইন অ্যাক্সেসেরও ৩০ দিনের সীমা (দেখো Module 16 নোট)
    )
    db.add(download)
    db.commit()
    db.refresh(download)
    return download


@router.get("/downloads", response_model=list[OfflineDownloadOut])
def list_my_downloads(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    stmt = select(OfflineDownload).where(OfflineDownload.user_id == current_user.id)
    return list(db.scalars(stmt))

@router.patch("/comments/{comment_id}", response_model=CommentOut)
def edit_comment(
    comment_id: int,
    payload: CommentUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    body = payload.body.strip()
    if not body:
        raise HTTPException(status_code=400, detail="মন্তব্য ফাঁকা হতে পারে না")
    comment = db.scalar(select(Comment).where(Comment.id == comment_id))
    if not comment or comment.deleted_at is not None:
        raise HTTPException(status_code=404, detail="কমেন্ট পাওয়া যায়নি")
    if comment.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="শুধু নিজের কমেন্ট এডিট করা যায়")
    comment.body = body
    db.commit()
    db.refresh(comment)
    return comment
