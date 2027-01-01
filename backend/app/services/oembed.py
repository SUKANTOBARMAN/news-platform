"""সোশ্যাল/মিডিয়া এমবেড: লিংক চেনা (provider + id) ও প্রোভাইডারের oEmbed থেকে শিরোনাম/লেখক/থাম্বনেইল আনা।

নিরাপত্তা: (১) ব্যবহারকারীর URL কখনো সরাসরি ফেচ হয় না — শুধু নির্দিষ্ট প্রোভাইডার-এন্ডপয়েন্টে কোয়েরি-প্যারামিটার হিসেবে যায়;
(২) শুধু https + অনুমোদিত ডোমেইন; (৩) রিডাইরেক্ট অনুসরণ নেই, টাইমআউট ৫ সেকেন্ড, উত্তর ২৫৬ KB-র বেশি নয়;
(৪) তৃতীয় পক্ষের HTML কখনো সংরক্ষণ/রেন্ডার হয় না — শুধু টেক্সট ফিল্ড।
"""
import re
import time
from dataclasses import dataclass
from urllib.parse import parse_qs, quote, urlparse

import httpx

from app.core.config import settings

MAX_BYTES = 256 * 1024
TTL = 24 * 3600
_cache: dict[str, tuple[float, dict]] = {}

_YT_ID = re.compile(r"^[A-Za-z0-9_-]{11}$")


@dataclass
class Parsed:
    provider: str
    url: str       # নরমালাইজড (https)
    embed_id: str  # প্রোভাইডার-ভেদে আইডি/পথ


def _host(p) -> str:
    h = (p.hostname or "").lower()
    return h[4:] if h.startswith("www.") else h


def parse_url(raw: str) -> Parsed | None:
    """চেনা প্ল্যাটফর্মের লিংক হলে Parsed, নইলে None (সাধারণ লিংক)।"""
    if not isinstance(raw, str) or len(raw) > 2048 or re.search(r"[\x00-\x1f\s]", raw.strip()):
        return None
    raw = raw.strip()
    p = urlparse(raw)
    if p.scheme not in ("http", "https") or not p.hostname or p.username or p.password:
        return None
    h = _host(p)
    parts = [s for s in p.path.split("/") if s]
    q = parse_qs(p.query)

    if h in ("youtube.com", "m.youtube.com", "youtube-nocookie.com"):
        vid = (q.get("v") or [""])[0]
        if not vid and len(parts) >= 2 and parts[0] in ("shorts", "embed", "live", "v"):
            vid = parts[1]
        if _YT_ID.match(vid or ""):
            return Parsed("youtube", f"https://www.youtube.com/watch?v={vid}", vid)
    elif h == "youtu.be" and parts and _YT_ID.match(parts[0]):
        return Parsed("youtube", f"https://www.youtube.com/watch?v={parts[0]}", parts[0])
    elif h in ("vimeo.com", "player.vimeo.com"):
        vid = next((s for s in parts if s.isdigit()), "")
        if vid:
            return Parsed("vimeo", f"https://vimeo.com/{vid}", vid)
    elif h == "open.spotify.com":
        # /intl-xx/ উপসর্গ বাদ
        if parts and parts[0].startswith("intl-"):
            parts = parts[1:]
        if len(parts) >= 2 and parts[0] in ("track", "episode", "show", "album", "playlist") and re.match(r"^[A-Za-z0-9]{10,30}$", parts[1]):
            return Parsed("spotify", f"https://open.spotify.com/{parts[0]}/{parts[1]}", f"{parts[0]}/{parts[1]}")
    elif h == "soundcloud.com" and len(parts) >= 2:
        path = "/".join(parts[:3])
        if re.match(r"^[A-Za-z0-9_\-./]+$", path):
            return Parsed("soundcloud", f"https://soundcloud.com/{path}", path)
    elif h in ("twitter.com", "x.com", "mobile.twitter.com"):
        if len(parts) >= 3 and parts[1] == "status" and parts[2].isdigit():
            return Parsed("twitter", f"https://x.com/{parts[0]}/status/{parts[2]}", parts[2])
    elif h in ("facebook.com", "m.facebook.com", "fb.watch", "fb.com"):
        if parts:
            clean = f"https://{'www.facebook.com' if h != 'fb.watch' else 'fb.watch'}{p.path}"
            if (q.get("v") or q.get("story_fbid")) and h != "fb.watch":
                key = "v" if q.get("v") else "story_fbid"
                clean += f"?{key}={quote(q[key][0], safe='')}" + (f"&id={quote(q['id'][0], safe='')}" if q.get("id") else "")
            return Parsed("facebook", clean[:1000], "")
    elif h == "instagram.com":
        if len(parts) >= 2 and parts[0] in ("p", "reel", "tv") and re.match(r"^[A-Za-z0-9_-]{5,20}$", parts[1]):
            return Parsed("instagram", f"https://www.instagram.com/{parts[0]}/{parts[1]}/", f"{parts[0]}/{parts[1]}")
    elif h == "tiktok.com":
        if len(parts) >= 3 and parts[1] == "video" and parts[2].isdigit() and parts[0].startswith("@"):
            return Parsed("tiktok", f"https://www.tiktok.com/{parts[0]}/video/{parts[2]}", parts[2])
    elif h == "t.me" and len(parts) >= 2 and parts[-1].isdigit():
        return Parsed("telegram", f"https://t.me/{parts[0]}/{parts[-1]}", f"{parts[0]}/{parts[-1]}")
    elif h == "threads.net" and parts:
        return Parsed("threads", f"https://www.threads.net{p.path}"[:1000], "")
    return None


class _Strip:
    _tag = re.compile(r"<[^>]+>")
    _ws = re.compile(r"\s+")

    @classmethod
    def text(cls, html: str, limit: int = 280) -> str:
        t = cls._tag.sub(" ", html or "")
        t = t.replace("&amp;", "&").replace("&quot;", '"').replace("&#39;", "'").replace("&lt;", "<").replace("&gt;", ">").replace("&mdash;", "—")
        return cls._ws.sub(" ", t).strip()[:limit]


def _endpoint(parsed: Parsed) -> tuple[str, dict, dict] | None:
    """(oEmbed URL, params, ঐচ্ছিক হেডার) — ফেসবুক/ইনস্টাগ্রামে Meta চাবি না থাকলে None।"""
    u = parsed.url
    pr = parsed.provider
    if pr == "youtube":
        return "https://www.youtube.com/oembed", {"url": u, "format": "json"}, {}
    if pr == "vimeo":
        return "https://vimeo.com/api/oembed.json", {"url": u}, {}
    if pr == "spotify":
        return "https://open.spotify.com/oembed", {"url": u}, {}
    if pr == "soundcloud":
        return "https://soundcloud.com/oembed", {"url": u, "format": "json"}, {}
    if pr == "twitter":
        return "https://publish.twitter.com/oembed", {"url": u, "omit_script": "1", "dnt": "true"}, {}
    if pr == "tiktok":
        return "https://www.tiktok.com/oembed", {"url": u}, {}
    if pr in ("facebook", "instagram") and settings.META_APP_ID and settings.META_APP_SECRET:
        token = f"{settings.META_APP_ID}|{settings.META_APP_SECRET}"
        if pr == "instagram":
            ep = "instagram_oembed"
        else:
            ep = "oembed_video" if ("/videos/" in u or "/watch" in u or "fb.watch" in u or "?v=" in u) else "oembed_post"
        return f"https://graph.facebook.com/v19.0/{ep}", {"url": u, "access_token": token, "omit_script": "true"}, {}
    return None


def resolve(raw_url: str, *, client: httpx.Client | None = None) -> dict:
    """{ok, provider, url, embedId, title, author, thumbnail, status, reason}"""
    parsed = parse_url(raw_url)
    if not parsed:
        return {"ok": False, "provider": "link", "url": (raw_url or "")[:500], "status": "unknown",
                "reason": "এই লিংকটি চেনা সোশ্যাল/মিডিয়া প্ল্যাটফর্মের নয় — সাধারণ লিংক হিসেবে বসবে"}
    base = {"ok": True, "provider": parsed.provider, "url": parsed.url, "embedId": parsed.embed_id,
            "title": "", "author": "", "thumbnail": "", "status": "ok", "reason": ""}
    now = time.time()
    hit = _cache.get(parsed.url)
    if hit and hit[0] > now:
        return dict(hit[1])
    ep = _endpoint(parsed)
    if ep is None:
        base["status"] = "unchecked"
        base["reason"] = "প্রিভিউ আনতে প্ল্যাটফর্মের চাবি লাগে (সার্ভারে সেট নেই) — শুধু লিংক-কার্ড বসবে"
        return base
    url, params, headers = ep
    own = client is None
    c = client or httpx.Client(timeout=5.0, follow_redirects=False)
    try:
        with c.stream("GET", url, params=params, headers=headers) as r:
            if r.status_code in (404, 401, 403, 410):
                base.update(ok=True, status="broken", reason="মূল পোস্ট পাওয়া যাচ্ছে না (মোছা বা ব্যক্তিগত হতে পারে)")
                _cache[parsed.url] = (now + 3600, dict(base))
                return base
            if r.status_code != 200:
                base.update(status="unchecked", reason=f"প্রিভিউ আনা যায়নি ({r.status_code})")
                return base
            data = b""
            for chunk in r.iter_bytes():
                data += chunk
                if len(data) > MAX_BYTES:
                    base.update(status="unchecked", reason="প্রিভিউ উত্তর অতিরিক্ত বড়")
                    return base
        import json
        j = json.loads(data.decode("utf-8", "replace"))
    except (httpx.HTTPError, ValueError):
        base.update(status="unchecked", reason="প্রিভিউ আনা যায়নি (নেটওয়ার্ক/উত্তর সমস্যা)")
        return base
    finally:
        if own:
            c.close()
    title = j.get("title") if isinstance(j.get("title"), str) else ""
    if not title and isinstance(j.get("html"), str):
        title = _Strip.text(j["html"])
    thumb = j.get("thumbnail_url") if isinstance(j.get("thumbnail_url"), str) else ""
    if thumb:
        tp = urlparse(thumb)
        thumb = thumb if tp.scheme == "https" and tp.hostname and len(thumb) <= 2048 and not re.search(r"\s", thumb) else ""
    base["title"] = _Strip.text(title, 300)
    base["author"] = _Strip.text(j.get("author_name") if isinstance(j.get("author_name"), str) else "", 120)
    base["thumbnail"] = thumb
    if len(_cache) > 500:
        _cache.clear()
    _cache[parsed.url] = (now + TTL, dict(base))
    return base
