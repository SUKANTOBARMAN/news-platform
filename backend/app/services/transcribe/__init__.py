"""অডিও-থেকে-লেখা: প্রোভাইডার ইন্টারফেস + ffmpeg প্রস্তুতি + ব্যাকগ্রাউন্ড রানার।

নিয়ম: ফলাফল সবসময় "খসড়া" — মানুষ যাচাই না করলে প্রকাশযোগ্য নয়।
"""
from __future__ import annotations

import logging
import os
import subprocess
import threading
import uuid
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta
from pathlib import Path
from typing import Callable, Protocol

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.db.session import SessionLocal
from app.models.transcription import TranscriptionJob

log = logging.getLogger("transcribe")

# ফাইলের প্রথম বাইট দেখে ধরন চেনা (এক্সটেনশন বিশ্বাস করা হয় না)
_MAGIC: list[tuple[bytes, int, str]] = [
    (b"ID3", 0, "mp3"), (b"\xff\xfb", 0, "mp3"), (b"\xff\xf3", 0, "mp3"), (b"\xff\xf2", 0, "mp3"),
    (b"RIFF", 0, "wav"), (b"OggS", 0, "ogg"), (b"fLaC", 0, "flac"),
    (b"\x1a\x45\xdf\xa3", 0, "webm"), (b"ftyp", 4, "m4a"),
]


def sniff_audio(head: bytes) -> str | None:
    for sig, off, kind in _MAGIC:
        if head[off:off + len(sig)] == sig:
            return kind
    return None


def audio_dir() -> Path:
    p = Path(settings.TRANSCRIBE_AUDIO_DIR)
    p.mkdir(parents=True, exist_ok=True)
    return p


def new_audio_path(kind: str) -> Path:
    return audio_dir() / f"{uuid.uuid4().hex}.{kind}"


def probe_duration(path: str) -> float | None:
    try:
        out = subprocess.run(
            ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "default=nk=1:nw=1", path],
            capture_output=True, text=True, timeout=30,
        )
        return float(out.stdout.strip())
    except Exception:
        return None


def to_wav16k(src: str, dst: str) -> None:
    """মনো ১৬kHz WAV — ইঞ্জিনের জন্য সবচেয়ে নিরাপদ বিন্যাস।"""
    r = subprocess.run(
        ["ffmpeg", "-y", "-v", "error", "-i", src, "-ac", "1", "-ar", "16000", dst],
        capture_output=True, text=True, timeout=3600,
    )
    if r.returncode != 0:
        raise RuntimeError("অডিও পড়া যায়নি (ফাইল নষ্ট হতে পারে)")


class Engine(Protocol):
    def transcribe(self, wav_path: str, language: str, duration: float | None,
                   on_progress: Callable[[int], None]) -> list[dict]:
        """[{start, end, text}] ফেরত দেয়।"""


class MockEngine:
    """টেস্ট/ডেমোর জন্য — আসল রূপান্তর করে না।"""

    def transcribe(self, wav_path, language, duration, on_progress):
        on_progress(50)
        segs = [
            {"start": 0.0, "end": 4.0, "text": "এটি একটি পরীক্ষামূলক বাক্য।"},
            {"start": 4.0, "end": 9.5, "text": "দ্বিতীয় বাক্যটি এখানে।"},
        ]
        on_progress(100)
        return segs


class WhisperEngine:
    """faster-whisper — নিজের সার্ভারে চলে, অডিও বাইরে যায় না।"""
    _model = None
    _lock = threading.Lock()

    def _load(self):
        with self._lock:
            if WhisperEngine._model is None:
                from faster_whisper import WhisperModel  # ঐচ্ছিক নির্ভরতা

                WhisperEngine._model = WhisperModel(settings.TRANSCRIBE_WHISPER_MODEL, compute_type="int8")
            return WhisperEngine._model

    def transcribe(self, wav_path, language, duration, on_progress):
        model = self._load()
        it, _info = model.transcribe(wav_path, language=language, vad_filter=True)
        segs = []
        for s in it:
            segs.append({"start": round(s.start, 2), "end": round(s.end, 2), "text": s.text.strip()})
            if duration:
                on_progress(min(99, int(s.end / duration * 100)))
        on_progress(100)
        return segs


class OpenAIEngine:
    """ক্লাউড (ঐচ্ছিক): অডিও তৃতীয় পক্ষের সার্ভারে যায় — .env-এ কী দিলেই চালু।"""

    def transcribe(self, wav_path, language, duration, on_progress):
        import httpx

        if not settings.TRANSCRIBE_OPENAI_KEY:
            raise RuntimeError("ক্লাউড প্রোভাইডারের কী সেট করা নেই")
        with open(wav_path, "rb") as f:
            r = httpx.post(
                "https://api.openai.com/v1/audio/transcriptions",
                headers={"Authorization": f"Bearer {settings.TRANSCRIBE_OPENAI_KEY}"},
                data={"model": "whisper-1", "language": language, "response_format": "verbose_json"},
                files={"file": ("audio.wav", f, "audio/wav")}, timeout=600,
            )
        if r.status_code != 200:
            raise RuntimeError("ক্লাউড সার্ভিস ব্যর্থ হয়েছে")
        segs = [{"start": round(s["start"], 2), "end": round(s["end"], 2), "text": s["text"].strip()}
                for s in r.json().get("segments", [])]
        on_progress(100)
        return segs


def get_engine() -> Engine:
    p = settings.TRANSCRIBE_PROVIDER
    if p == "mock":
        return MockEngine()
    if p == "openai":
        return OpenAIEngine()
    return WhisperEngine()


def available() -> bool:
    if settings.TRANSCRIBE_PROVIDER in ("mock",):
        return True
    if settings.TRANSCRIBE_PROVIDER == "openai":
        return bool(settings.TRANSCRIBE_OPENAI_KEY)
    try:
        import faster_whisper  # noqa: F401
        return True
    except Exception:
        return False


def process_job(job_id: int) -> None:
    """একটি কাজ চালায় (আলাদা থ্রেডে)। নিজের DB সেশন খোলে।"""
    with SessionLocal() as db:
        job = db.get(TranscriptionJob, job_id)
        if not job or job.status not in ("queued",) or not job.audio_path:
            return
        job.status, job.progress = "processing", 1
        db.commit()
        wav = str(Path(job.audio_path).with_suffix(".16k.wav"))
        try:
            to_wav16k(job.audio_path, wav)

            def prog(p: int):
                job.progress = max(1, min(99, p))
                db.commit()

            segs = get_engine().transcribe(wav, job.language, job.duration_sec, prog)
            segs = [s for s in segs if s.get("text")]
            job.segments = segs
            job.text = "\n".join(s["text"] for s in segs)
            job.status, job.progress = "done", 100
            job.finished_at = datetime.utcnow()
            job.audio_delete_after = job.finished_at + timedelta(days=settings.TRANSCRIBE_AUDIO_KEEP_DAYS)
            job.delete_after = job.finished_at + timedelta(days=settings.TRANSCRIBE_TEXT_KEEP_DAYS)
            db.commit()
            _notify(db, job)
        except Exception as e:  # noqa: BLE001
            log.exception("transcription failed job=%s", job_id)
            db.rollback()
            job = db.get(TranscriptionJob, job_id)
            job.status = "failed"
            job.error = (str(e) if isinstance(e, RuntimeError) else "রূপান্তর ব্যর্থ হয়েছে — পরে আবার চেষ্টা করুন")[:480]
            job.finished_at = datetime.utcnow()
            job.audio_delete_after = job.finished_at + timedelta(days=settings.TRANSCRIBE_AUDIO_KEEP_DAYS)
            job.delete_after = job.finished_at + timedelta(days=settings.TRANSCRIBE_TEXT_KEEP_DAYS)
            db.commit()
            _notify(db, job)
        finally:
            try:
                os.remove(wav)
            except OSError:
                pass


def _notify(db: Session, job: TranscriptionJob) -> None:
    try:
        from app.services.notify import notify

        ok = job.status == "done"
        notify(db, [job.user_id], type="transcription",
               title="অডিও থেকে লেখা তৈরি — যাচাই করুন" if ok else "অডিও থেকে লেখা ব্যর্থ হয়েছে",
               body=job.filename)
        db.commit()
    except Exception:
        log.exception("notify failed")


_pool = ThreadPoolExecutor(max_workers=1, thread_name_prefix="transcribe")  # ভারী কাজ — একটার পর একটা


def submit(job_id: int) -> None:
    _pool.submit(process_job, job_id)


def cleanup_expired(db: Session | None = None) -> dict:
    """মেয়াদোত্তীর্ণ অডিও ও লেখা মোছে। {audio, text} সংখ্যা ফেরত দেয়।"""
    def _run(s: Session) -> dict:
        now = datetime.utcnow()
        a = t = 0
        # আটকে থাকা কাজ (সার্ভার বন্ধ হয়ে গিয়ে থাকলে) ৩ ঘণ্টা পর ব্যর্থ ধরা হয়
        for j in s.scalars(select(TranscriptionJob).where(
                TranscriptionJob.status.in_(("queued", "processing")),
                TranscriptionJob.created_at <= now - timedelta(hours=3))):
            j.status, j.error, j.finished_at = "failed", "কাজটি মাঝপথে থেমে গেছে — আবার দিন", now
            j.audio_delete_after = now + timedelta(days=settings.TRANSCRIBE_AUDIO_KEEP_DAYS)
            j.delete_after = now + timedelta(days=settings.TRANSCRIBE_TEXT_KEEP_DAYS)
        for j in s.scalars(select(TranscriptionJob).where(
                TranscriptionJob.audio_path.is_not(None), TranscriptionJob.audio_delete_after <= now)):
            _rm(j.audio_path)
            j.audio_path = None
            a += 1
        for j in s.scalars(select(TranscriptionJob).where(TranscriptionJob.delete_after <= now)):
            _rm(j.audio_path)
            s.delete(j)
            t += 1
        s.commit()
        return {"audio": a, "text": t}

    if db is not None:
        return _run(db)
    with SessionLocal() as s:
        return _run(s)


def _rm(path: str | None) -> None:
    if path:
        try:
            os.remove(path)
        except OSError:
            pass
