"""Module 11 — Multimedia & Live News (তৈরি/লাইভ আপডেট), Role: editorial"""
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_db
from app.models.taxonomy import Category
from app.models.user import User
from app.models.article import Article
from app.models.multimedia import AudioArticle, LiveEvent, LiveUpdate, Podcast, PodcastEpisode
from app.schemas.multimedia import (
    AudioArticleOut,
    LiveEventCreate, LiveEventOut, LiveUpdateCreate, LiveUpdateOut,
    PodcastCreate, PodcastEpisodeCreate, PodcastEpisodeOut, PodcastOut,
)
router = APIRouter()


def _utcnow() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


@router.post("/podcasts", response_model=PodcastOut, status_code=status.HTTP_201_CREATED)
def create_podcast(
    payload: PodcastCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    existing = db.scalar(select(Podcast).where(Podcast.slug == payload.slug))
    if existing:
        raise HTTPException(status_code=400, detail="এই slug দিয়ে পডকাস্ট আগে থেকেই আছে")

    podcast = Podcast(**payload.model_dump(), host_id=current_user.id)
    db.add(podcast)
    db.commit()
    db.refresh(podcast)
    return podcast


@router.post("/podcasts/{podcast_id}/episodes", response_model=PodcastEpisodeOut, status_code=201)
def add_episode(podcast_id: int, payload: PodcastEpisodeCreate, db: Session = Depends(get_db)):
    podcast = db.scalar(select(Podcast).where(Podcast.id == podcast_id))
    if not podcast:
        raise HTTPException(status_code=404, detail="পডকাস্ট পাওয়া যায়নি")

    existing = db.scalar(select(PodcastEpisode).where(PodcastEpisode.slug == payload.slug))
    if existing:
        raise HTTPException(status_code=400, detail="এই slug দিয়ে এপিসোড আগে থেকেই আছে")

    episode = PodcastEpisode(podcast_id=podcast_id, **payload.model_dump(), published_at=_utcnow())
    db.add(episode)
    db.commit()
    db.refresh(episode)
    return episode


@router.post("/live-events", response_model=LiveEventOut, status_code=status.HTTP_201_CREATED)
def create_live_event(payload: LiveEventCreate, db: Session = Depends(get_db)):
    existing = db.scalar(select(LiveEvent).where(LiveEvent.slug == payload.slug))
    if existing:
        raise HTTPException(status_code=400, detail="এই slug দিয়ে ইভেন্ট আগে থেকেই আছে")

    category = db.scalar(select(Category).where(Category.id == payload.primary_category_id))
    if not category:
        raise HTTPException(status_code=404, detail="ক্যাটাগরি পাওয়া যায়নি")

    event = LiveEvent(**payload.model_dump(), status="upcoming")
    db.add(event)
    db.commit()
    db.refresh(event)
    return event


@router.post("/live-events/{event_id}/start", response_model=LiveEventOut)
def start_live_event(event_id: int, db: Session = Depends(get_db)):
    event = db.scalar(select(LiveEvent).where(LiveEvent.id == event_id))
    if not event:
        raise HTTPException(status_code=404, detail="ইভেন্ট পাওয়া যায়নি")
    event.status = "live"
    db.commit()
    db.refresh(event)
    return event


@router.post("/live-events/{event_id}/end", response_model=LiveEventOut)
def end_live_event(event_id: int, db: Session = Depends(get_db)):
    event = db.scalar(select(LiveEvent).where(LiveEvent.id == event_id))
    if not event:
        raise HTTPException(status_code=404, detail="ইভেন্ট পাওয়া যায়নি")
    event.status = "ended"
    event.end_time = _utcnow()
    db.commit()
    db.refresh(event)
    return event


@router.post("/live-events/{event_id}/updates", response_model=LiveUpdateOut, status_code=201)
def add_live_update(
    event_id: int,
    payload: LiveUpdateCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    append-only -- এই আপডেট কখনো এডিট/ডিলিট হবে না, correction লাগলে নতুন
    আপডেট যোগ হবে (দেখো models/multimedia.py-এর LiveUpdate নোট)।
    """
    event = db.scalar(select(LiveEvent).where(LiveEvent.id == event_id))
    if not event:
        raise HTTPException(status_code=404, detail="ইভেন্ট পাওয়া যায়নি")
    if event.status != "live":
        raise HTTPException(status_code=400, detail="ইভেন্টটি এখন লাইভ না")

    update = LiveUpdate(
        live_event_id=event_id,
        author_id=current_user.id,
        **payload.model_dump(),
        published_at=_utcnow(),
    )
    db.add(update)
    db.commit()
    db.refresh(update)
    return update


# ── Audio Articles (TTS) ──


@router.post("/articles/{article_id}/audio", response_model=AudioArticleOut, status_code=201)
def request_audio_generation(article_id: int, db: Session = Depends(get_db)):
    """
    সততার নোট: এটা আসল TTS জেনারেশন করে না (OpenAI/ElevenLabs ইন্টিগ্রেশন
    নেই এই স্ক্যাফোল্ডে) -- শুধু একটা "pending" রেকর্ড তৈরি করে, যেটা বাস্তবে
    একটা background job trigger করবে যা audio_url পূরণ করে status="ready"
    করে দেবে। এখানে শুধু কাঠামো ও ওয়ার্কফ্লো দেখানো হচ্ছে।
    """
    article = db.scalar(select(Article).where(Article.id == article_id))
    if not article:
        raise HTTPException(status_code=404, detail="আর্টিকেল পাওয়া যায়নি")

    existing = db.scalar(select(AudioArticle).where(AudioArticle.article_id == article_id))
    if existing:
        raise HTTPException(status_code=400, detail="এই আর্টিকেলের জন্য অডিও অলরেডি আছে")

    audio = AudioArticle(article_id=article_id, language=article.locale, status="pending")
    db.add(audio)
    db.commit()
    db.refresh(audio)
    return audio


@router.post("/audio/{audio_id}/mark-ready", response_model=AudioArticleOut)
def mark_audio_ready(audio_id: int, audio_url: str, duration_seconds: int, db: Session = Depends(get_db)):
    """
    ডেভ-টেস্টিং-এর জন্য ম্যানুয়াল endpoint -- প্রোডাকশনে এটা TTS background
    job নিজে থেকে কল করবে (job সম্পন্ন হলে)।
    """
    audio = db.scalar(select(AudioArticle).where(AudioArticle.id == audio_id))
    if not audio:
        raise HTTPException(status_code=404, detail="অডিও রেকর্ড পাওয়া যায়নি")

    audio.audio_url = audio_url
    audio.duration_seconds = duration_seconds
    audio.status = "ready"
    db.commit()
    db.refresh(audio)
    return audio