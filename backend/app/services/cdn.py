"""Cloudflare purge (ধাপ ৫) — CLOUDFLARE_ZONE_ID/API_TOKEN না থাকলে কিছুই করে না।

কেন শুধু নির্দিষ্ট URL: প্যারামিটারসহ তালিকার সব ভ্যারিয়েন্ট জানা যায় না (Cache-Tag শুধু Enterprise-এ)।
তাই আর্টিকেল ও প্রধান তালিকা purge হয়; বাকি তালিকা s-maxage (ডিফল্ট ৩০ সে.) পরে নিজে নতুন হয়।
"""
import json
import logging
import threading
import urllib.request

from app.core.config import settings

log = logging.getLogger("cdn")
CHUNK = 30  # Cloudflare এক কলে সর্বোচ্চ ৩০ URL
sent: list[list[str]] = []  # টেস্টে দেখার জন্য (APP_ENV=local/test এ জমা হয়)


def enabled() -> bool:
    return bool(settings.CLOUDFLARE_ZONE_ID and settings.CLOUDFLARE_API_TOKEN and settings.PUBLIC_API_BASE)


def urls_for(slugs: list[str]) -> list[str]:
    base = settings.PUBLIC_API_BASE.rstrip("/")
    urls = [f"{base}/articles/{s}" for s in slugs]
    urls += [f"{base}/articles/", f"{base}/articles/trending"]
    return list(dict.fromkeys(urls))


def purge(urls: list[str]) -> bool:
    """সব চাঙ্ক সফল হলে True। ব্যর্থ হলে লগ — সাইট চলতে থাকে (TTL-এ ঠিক হবে)।"""
    if not enabled() or not urls:
        return False
    ok = True
    for i in range(0, len(urls), CHUNK):
        chunk = urls[i : i + CHUNK]
        sent.append(chunk)
        req = urllib.request.Request(
            f"https://api.cloudflare.com/client/v4/zones/{settings.CLOUDFLARE_ZONE_ID}/purge_cache",
            data=json.dumps({"files": chunk}).encode(),
            headers={"Authorization": f"Bearer {settings.CLOUDFLARE_API_TOKEN}", "Content-Type": "application/json"},
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=5) as r:  # noqa: S310 — স্থির HTTPS URL
                ok = ok and r.status == 200
        except Exception:
            log.exception("CDN purge ব্যর্থ (%d URL)", len(chunk))
            ok = False
    return ok


def schedule_purge(slugs: list[str]) -> None:
    """commit-এর পর কল হয়। রিকোয়েস্ট আটকায় না: Celery থাকলে টাস্কে, নইলে ডেমন থ্রেডে।"""
    if not enabled():
        return
    urls = urls_for(slugs)
    if settings.CELERY_ENABLED:
        try:
            from app.worker import purge_cdn

            purge_cdn.delay(urls)
            return
        except Exception:
            log.exception("Celery-তে purge পাঠানো যায়নি — থ্রেডে চালানো হচ্ছে")
    threading.Thread(target=purge, args=(urls,), daemon=True).start()
