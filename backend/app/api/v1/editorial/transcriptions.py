"""অডিও ফাইল থেকে লেখা: আপলোড → ব্যাকগ্রাউন্ডে রূপান্তর → খসড়া ফলাফল।
নিজের কাজ নিজে দেখা যায়; articles.edit_any থাকলে অন্যের কাজও।"""
import os
from datetime import datetime, timedelta

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from fastapi.responses import FileResponse
from pydantic import BaseModel
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_db, require_permission
from app.core.config import settings
from app.models.transcription import TranscriptionJob
from app.models.user import User
from app.services import transcribe as tr

router = APIRouter()
_LANGS = {"bn", "en", "hi"}


def _out(j: TranscriptionJob, full: bool = False) -> dict:
    d = {
        "id": j.id, "article_id": j.article_id, "filename": j.filename, "language": j.language,
        "status": j.status, "progress": j.progress, "duration_sec": j.duration_sec, "error": j.error,
        "created_at": j.created_at.isoformat() + "Z" if j.created_at else None,
        "has_audio": bool(j.audio_path),
        "delete_after": j.delete_after.isoformat() + "Z" if j.delete_after else None,
    }
    if full:
        d["text"], d["segments"] = j.text, j.segments or []
    return d


def _get(db: Session, user: User, job_id: int) -> TranscriptionJob:
    j = db.get(TranscriptionJob, job_id)
    if not j or (j.user_id != user.id and not user.has_permission("articles.edit_any")):
        raise HTTPException(404, "কাজটি পাওয়া যায়নি")
    return j


@router.get("/status")
def provider_status(user: User = Depends(get_current_user)):
    return {
        "available": tr.available(), "provider": settings.TRANSCRIBE_PROVIDER,
        "max_mb": settings.TRANSCRIBE_MAX_MB, "max_minutes": settings.TRANSCRIBE_MAX_MINUTES,
        "daily_limit": settings.TRANSCRIBE_DAILY_LIMIT,
        "audio_keep_days": settings.TRANSCRIBE_AUDIO_KEEP_DAYS, "text_keep_days": settings.TRANSCRIBE_TEXT_KEEP_DAYS,
        "external": settings.TRANSCRIBE_PROVIDER == "openai",  # অডিও বাইরের সার্ভারে যায় কি না
    }


@router.post("", status_code=status.HTTP_202_ACCEPTED)
def create_job(
    file: UploadFile = File(...),
    language: str = Form("bn"),
    article_id: int | None = Form(None),
    user: User = Depends(require_permission("transcriptions.create")),
    db: Session = Depends(get_db),
):
    if language not in _LANGS:
        raise HTTPException(400, "ভাষা সমর্থিত নয়")
    if not tr.available():
        raise HTTPException(503, "অডিও-থেকে-লেখা সেবা এই সার্ভারে চালু নেই")
    since = datetime.utcnow() - timedelta(days=1)
    used = db.scalar(select(func.count()).select_from(TranscriptionJob).where(
        TranscriptionJob.user_id == user.id, TranscriptionJob.created_at >= since)) or 0
    if used >= settings.TRANSCRIBE_DAILY_LIMIT:
        raise HTTPException(429, f"দিনে সর্বোচ্চ {settings.TRANSCRIBE_DAILY_LIMIT}টি অডিও দেওয়া যায়")

    head = file.file.read(16)
    kind = tr.sniff_audio(head)
    if not kind:
        raise HTTPException(400, "এটি সমর্থিত অডিও ফাইল নয় (mp3, wav, m4a, ogg, flac, webm)")
    file.file.seek(0)
    path = tr.new_audio_path(kind)
    limit = settings.TRANSCRIBE_MAX_MB * 1024 * 1024
    size = 0
    try:
        with open(path, "wb") as out:
            while chunk := file.file.read(1024 * 1024):
                size += len(chunk)
                if size > limit:
                    raise HTTPException(413, f"ফাইল {settings.TRANSCRIBE_MAX_MB} MB-এর বেশি হতে পারবে না")
                out.write(chunk)
        dur = tr.probe_duration(str(path))
        if dur is None:
            raise HTTPException(400, "অডিও পড়া যায়নি — ফাইলটি নষ্ট হতে পারে")
        if dur > settings.TRANSCRIBE_MAX_MINUTES * 60:
            raise HTTPException(413, f"অডিও {settings.TRANSCRIBE_MAX_MINUTES} মিনিটের বেশি হতে পারবে না")
    except HTTPException:
        try:
            os.remove(path)
        except OSError:
            pass
        raise
    name = (file.filename or "audio")[:200]
    job = TranscriptionJob(user_id=user.id, article_id=article_id, filename=name, audio_path=str(path),
                           language=language, status="queued", duration_sec=dur)
    db.add(job)
    db.commit()
    tr.submit(job.id)
    return _out(job)


@router.get("")
def my_jobs(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = db.scalars(select(TranscriptionJob).where(TranscriptionJob.user_id == user.id)
                      .order_by(TranscriptionJob.id.desc()).limit(30))
    return [_out(j) for j in rows]


@router.get("/{job_id}")
def get_job(job_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return _out(_get(db, user, job_id), full=True)


@router.get("/{job_id}/audio")
def get_audio(job_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    j = _get(db, user, job_id)
    if not j.audio_path or not os.path.exists(j.audio_path):
        raise HTTPException(404, "অডিও আর সংরক্ষিত নেই")
    return FileResponse(j.audio_path, headers={"Cache-Control": "private, no-store"})


class SegmentsIn(BaseModel):
    segments: list[dict]


@router.patch("/{job_id}")
def save_edits(job_id: int, payload: SegmentsIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """সম্পাদিত লেখা সংরক্ষণ (শুধু start/end/text/speaker রাখা হয়)।"""
    j = _get(db, user, job_id)
    if j.status != "done":
        raise HTTPException(400, "কাজ এখনো শেষ হয়নি")
    clean = []
    for s in payload.segments[:5000]:
        try:
            clean.append({"start": float(s["start"]), "end": float(s["end"]),
                          "text": str(s.get("text", ""))[:5000], "speaker": str(s.get("speaker", ""))[:60]})
        except (KeyError, TypeError, ValueError):
            raise HTTPException(400, "অংশের বিন্যাস ঠিক নয়")
    j.segments = clean
    j.text = "\n".join(c["text"] for c in clean)
    db.commit()
    return _out(j, full=True)


@router.delete("/{job_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_job(job_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    j = _get(db, user, job_id)
    if j.status == "processing":
        raise HTTPException(409, "কাজ চলছে — শেষ হলে মুছুন")
    tr._rm(j.audio_path)
    db.delete(j)
    db.commit()
