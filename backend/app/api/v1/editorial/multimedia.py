"""Module 11 — Multimedia & Live News (তৈরি/লাইভ আপডেট), Role: editorial"""
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, UploadFile, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.crud import apply_update, ensure_unique, get_or_404, soft_delete
from app.api.deps import get_current_user, get_db
from app.models.taxonomy import Category
from app.models.user import User
from app.models.article import Article
from app.models.multimedia import AudioArticle, LiveEvent, LiveUpdate, Podcast, PodcastEpisode
from app.schemas.multimedia import (
    AudioArticleOut,
    LiveEventCreate, LiveEventOut, LiveUpdateCreate, LiveUpdateOut,
    PodcastCreate, PodcastEpisodeCreate, PodcastEpisodeOut, PodcastOut,
    LiveEventUpdate, LiveUpdateFlags, PodcastEpisodeUpdate, PodcastUpdate,
)
from app.utils.uploads import delete_upload, AUDIO_TYPES, IMAGE_TYPES, MAX_AUDIO_BYTES, MAX_IMAGE_BYTES, save_upload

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

@router.post("/podcasts/{podcast_id}/cover", response_model=PodcastOut)
def upload_podcast_cover(
    podcast_id: int,
    file: UploadFile,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    podcast = db.scalar(select(Podcast).where(Podcast.id == podcast_id))
    if not podcast:
        raise HTTPException(status_code=404, detail="পডকাস্ট পাওয়া যায়নি")
    podcast.cover_image_url = save_upload(file, "covers", IMAGE_TYPES, MAX_IMAGE_BYTES)
    db.commit()
    db.refresh(podcast)
    return podcast


@router.post("/episodes/{episode_id}/audio", response_model=PodcastEpisodeOut)
def upload_episode_audio(
    episode_id: int,
    file: UploadFile,
    db: Session = Depends(get_db),
):
    episode = db.scalar(select(PodcastEpisode).where(PodcastEpisode.id == episode_id))
    if not episode:
        raise HTTPException(status_code=404, detail="এপিসোড পাওয়া যায়নি")
    episode.audio_url = save_upload(file, "audio", AUDIO_TYPES, MAX_AUDIO_BYTES)
    db.commit()
    db.refresh(episode)
    return episode



# ── Phase 3: Update / Delete ──


@router.get("/podcasts", response_model=list[PodcastOut])
def list_podcasts_editor(db: Session = Depends(get_db)):
    """নিষ্ক্রিয়সহ সব পডকাস্ট (সম্পাদকের ভিউ)।"""
    return list(db.scalars(select(Podcast).order_by(Podcast.id.desc())))


@router.get("/podcasts/{podcast_id}", response_model=PodcastOut)
def get_podcast_editor(podcast_id: int, db: Session = Depends(get_db)):
    return get_or_404(db, Podcast, podcast_id, "পডকাস্ট পাওয়া যায়নি")


@router.get("/podcasts/{podcast_id}/episodes", response_model=list[PodcastEpisodeOut])
def list_episodes_editor(podcast_id: int, db: Session = Depends(get_db)):
    get_or_404(db, Podcast, podcast_id, "পডকাস্ট পাওয়া যায়নি")
    stmt = select(PodcastEpisode).where(PodcastEpisode.podcast_id == podcast_id).order_by(PodcastEpisode.id.desc())
    return list(db.scalars(stmt))


@router.patch("/podcasts/{podcast_id}", response_model=PodcastOut)
def update_podcast(podcast_id: int, payload: PodcastUpdate, db: Session = Depends(get_db)):
    p = get_or_404(db, Podcast, podcast_id, "পডকাস্ট পাওয়া যায়নি")
    if payload.slug is not None:
        ensure_unique(db, Podcast, "slug", payload.slug, p.id, "এই slug দিয়ে পডকাস্ট আগে থেকেই আছে")
    apply_update(p, payload)
    db.commit()
    db.refresh(p)
    return p


@router.delete("/podcasts/{podcast_id}", status_code=204)
def delete_podcast(podcast_id: int, db: Session = Depends(get_db)):
    """রিসাইকেল বিনে যায় (৩০ দিন ফেরানো যায়); ফাইল স্থায়ী মোছার সময় যায়।"""
    p = get_or_404(db, Podcast, podcast_id, "পডকাস্ট পাওয়া যায়নি")
    soft_delete(db, p, db.info.get("actor_id"))
    db.commit()


@router.patch("/episodes/{episode_id}", response_model=PodcastEpisodeOut)
def update_episode(episode_id: int, payload: PodcastEpisodeUpdate, db: Session = Depends(get_db)):
    ep = get_or_404(db, PodcastEpisode, episode_id, "এপিসোড পাওয়া যায়নি")
    if payload.slug is not None:
        ensure_unique(db, PodcastEpisode, "slug", payload.slug, ep.id, "এই slug দিয়ে এপিসোড আগে থেকেই আছে")
    apply_update(ep, payload)
    db.commit()
    db.refresh(ep)
    return ep


@router.delete("/episodes/{episode_id}", status_code=204)
def delete_episode(episode_id: int, db: Session = Depends(get_db)):
    ep = get_or_404(db, PodcastEpisode, episode_id, "এপিসোড পাওয়া যায়নি")
    url = ep.audio_url
    db.delete(ep)
    db.commit()
    delete_upload(url)


@router.get("/live-events", response_model=list[LiveEventOut])
def list_live_events_editor(db: Session = Depends(get_db)):
    return list(db.scalars(select(LiveEvent).order_by(LiveEvent.id.desc()).limit(200)))


@router.patch("/live-events/{event_id}", response_model=LiveEventOut)
def update_live_event(event_id: int, payload: LiveEventUpdate, db: Session = Depends(get_db)):
    ev = get_or_404(db, LiveEvent, event_id, "ইভেন্ট পাওয়া যায়নি")
    if payload.slug is not None:
        ensure_unique(db, LiveEvent, "slug", payload.slug, ev.id, "এই slug দিয়ে ইভেন্ট আগে থেকেই আছে")
    if payload.primary_category_id is not None:
        get_or_404(db, Category, payload.primary_category_id, "ক্যাটাগরি পাওয়া যায়নি")
    apply_update(ev, payload)
    db.commit()
    db.refresh(ev)
    return ev


@router.delete("/live-events/{event_id}", status_code=204)
def delete_live_event(event_id: int, db: Session = Depends(get_db)):
    """আপডেট থাকলে মোছা যায় না (append-only রেকর্ড) — শুধু খালি 'upcoming' ইভেন্ট।"""
    ev = get_or_404(db, LiveEvent, event_id, "ইভেন্ট পাওয়া যায়নি")
    if ev.updates or ev.status != "upcoming":
        raise HTTPException(status_code=409, detail="শুরু হওয়া বা আপডেটসহ ইভেন্ট মোছা যায় না")
    db.delete(ev)
    db.commit()


@router.patch("/live-events/{event_id}/updates/{update_id}", response_model=LiveUpdateOut)
def update_live_update_flags(event_id: int, update_id: int, payload: LiveUpdateFlags, db: Session = Depends(get_db)):
    u = db.get(LiveUpdate, update_id)
    if not u or u.live_event_id != event_id:
        raise HTTPException(status_code=404, detail="আপডেট পাওয়া যায়নি")
    apply_update(u, payload)
    db.commit()
    db.refresh(u)
    return u


@router.get("/articles/{article_id}/audio", response_model=AudioArticleOut)
def get_article_audio(article_id: int, db: Session = Depends(get_db)):
    a = db.scalar(select(AudioArticle).where(AudioArticle.article_id == article_id))
    if not a:
        raise HTTPException(status_code=404, detail="অডিও পাওয়া যায়নি")
    return a


@router.delete("/articles/{article_id}/audio", status_code=204)
def delete_article_audio(article_id: int, db: Session = Depends(get_db)):
    a = db.scalar(select(AudioArticle).where(AudioArticle.article_id == article_id))
    if not a:
        raise HTTPException(status_code=404, detail="অডিও পাওয়া যায়নি")
    db.delete(a)
    db.commit()
