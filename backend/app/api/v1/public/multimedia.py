"""Module 11 — Multimedia & Live News (পাবলিক ভিউ), Role: public"""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.api.deps import get_db
from app.models.multimedia import LiveEvent, Podcast, PodcastEpisode
from app.schemas.multimedia import LiveEventOut, PodcastEpisodeOut, PodcastOut

router = APIRouter()


@router.get("/podcasts", response_model=list[PodcastOut])
def list_podcasts(db: Session = Depends(get_db)):
    return list(db.scalars(select(Podcast).where(Podcast.is_active == True)))  # noqa: E712


@router.get("/podcasts/{slug}", response_model=PodcastOut)
def get_podcast(slug: str, db: Session = Depends(get_db)):
    podcast = db.scalar(select(Podcast).where(Podcast.slug == slug))
    if not podcast:
        raise HTTPException(status_code=404, detail="পডকাস্ট পাওয়া যায়নি")
    return podcast


@router.get("/podcasts/{slug}/episodes", response_model=list[PodcastEpisodeOut])
def list_episodes(slug: str, db: Session = Depends(get_db)):
    podcast = db.scalar(select(Podcast).where(Podcast.slug == slug))
    if not podcast:
        raise HTTPException(status_code=404, detail="পডকাস্ট পাওয়া যায়নি")

    stmt = select(PodcastEpisode).where(PodcastEpisode.podcast_id == podcast.id).order_by(
        PodcastEpisode.episode_number
    )
    return list(db.scalars(stmt))


@router.get("/live-events", response_model=list[LiveEventOut])
def list_live_events(status_filter: str | None = None, db: Session = Depends(get_db)):
    stmt = select(LiveEvent).options(selectinload(LiveEvent.updates))
    if status_filter:
        stmt = stmt.where(LiveEvent.status == status_filter)
    return list(db.scalars(stmt))


@router.get("/live-events/{slug}", response_model=LiveEventOut)
def get_live_event(slug: str, db: Session = Depends(get_db)):
    stmt = select(LiveEvent).where(LiveEvent.slug == slug).options(selectinload(LiveEvent.updates))
    event = db.scalar(stmt)
    if not event:
        raise HTTPException(status_code=404, detail="লাইভ ইভেন্ট পাওয়া যায়নি")
    return event