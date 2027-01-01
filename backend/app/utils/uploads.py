"""ফাইল আপলোডের সাধারণ হেল্পার (SYNC) — অডিও ও কভার ছবির জন্য।

ফাইল লোকাল ডিস্কে uploads/<subdir>/ এ যায়; প্রোডাকশনে S3-তে গেলে শুধু এই ফাইল বদলাবে।
"""
import os
import uuid

from fastapi import HTTPException, UploadFile

UPLOAD_ROOT = "uploads"

IMAGE_TYPES = {"image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp"}
AUDIO_TYPES = {
    "audio/mpeg": ".mp3",
    "audio/mp4": ".m4a",
    "audio/x-m4a": ".m4a",
    "audio/ogg": ".ogg",
    "audio/wav": ".wav",
    "audio/x-wav": ".wav",
}
MAX_IMAGE_BYTES = 5 * 1024 * 1024
MAX_AUDIO_BYTES = 100 * 1024 * 1024


_MAGIC = [
    (b"\xff\xd8\xff", "image/jpeg"),
    (b"\x89PNG\r\n\x1a\n", "image/png"),
    (b"GIF87a", "image/gif"),
    (b"GIF89a", "image/gif"),
]


def sniff_image_mime(head: bytes) -> str | None:
    """ফাইলের আসল ধরন বাইট দেখে বোঝে — ক্লায়েন্টের পাঠানো Content-Type বিশ্বাস করা হয় না।"""
    for sig, mime in _MAGIC:
        if head.startswith(sig):
            return mime
    if head[:4] == b"RIFF" and head[8:12] == b"WEBP":
        return "image/webp"
    return None


def save_upload(file: UploadFile, subdir: str, allowed: dict[str, str], max_bytes: int) -> str:
    """ফাইল যাচাই করে সেভ করে এবং পাবলিক URL (যেমন /uploads/covers/xx.jpg) ফেরত দেয়।"""
    if file.content_type not in allowed:
        raise HTTPException(status_code=400, detail=f"অসমর্থিত ফাইল টাইপ: {file.content_type}")

    content = file.file.read(max_bytes + 1)
    if len(content) > max_bytes:
        raise HTTPException(status_code=400, detail=f"ফাইল সাইজ {max_bytes // (1024 * 1024)} MB-এর বেশি")
    if not content:
        raise HTTPException(status_code=400, detail="ফাইলটি খালি")

    if file.content_type in IMAGE_TYPES and sniff_image_mime(content[:16]) != file.content_type:
        raise HTTPException(status_code=400, detail="ফাইলের ভেতরের ধরন ছবির সাথে মেলে না")

    folder = os.path.join(UPLOAD_ROOT, subdir)
    os.makedirs(folder, exist_ok=True)
    name = f"{uuid.uuid4().hex}{allowed[file.content_type]}"
    with open(os.path.join(folder, name), "wb") as out:
        out.write(content)
    return f"/{UPLOAD_ROOT}/{subdir}/{name}"


def delete_upload(url: str | None) -> None:
    """save_upload যে URL দিয়েছিল তার ফাইল মোছে (নিরাপদ — uploads ফোল্ডারের বাইরে কখনো নয়)।"""
    if not url or not url.startswith(f"/{UPLOAD_ROOT}/"):
        return
    root = os.path.realpath(UPLOAD_ROOT)
    path = os.path.realpath(url.lstrip("/"))
    if path.startswith(root + os.sep) and os.path.isfile(path):
        try:
            os.remove(path)
        except OSError:
            pass
