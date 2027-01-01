"""পাবলিক এন্ডপয়েন্টের রেসপন্স-ক্যাশ + ETag/Cache-Control (ধাপ ৫)।

নিয়ম:
- Authorization হেডার নেই (অতিথি) → ক্যাশ থেকে/ক্যাশে; `public, s-maxage` (CDN-ও রাখতে পারে)।
- Authorization আছে (ব্যক্তিভিত্তিক উত্তর) → ক্যাশ নয়; `private, no-store`।
- builder-এ HTTPException (৪০৪ ইত্যাদি) ক্যাশ হয় না, সরাসরি যায়।
"""
import hashlib
import json
from typing import Any, Callable

from fastapi import Request, Response
from fastapi.encoders import jsonable_encoder

from app.core import cache
from app.core.config import settings


def _cache_control(ttl: int) -> str:
    return f"public, max-age=0, s-maxage={ttl}, stale-while-revalidate={ttl * 2}"


def is_anonymous(request: Request) -> bool:
    return "authorization" not in request.headers


def cache_key(request: Request, name: str) -> str:
    q = "&".join(f"{k}={v}" for k, v in sorted(request.query_params.multi_items()))
    return f"pub:{cache.epoch()}:{name}:{request.url.path}?{q}"


def respond(request: Request, body: bytes, ttl: int) -> Response:
    etag = '"' + hashlib.sha1(body).hexdigest()[:24] + '"'
    headers = {"ETag": etag, "Cache-Control": _cache_control(ttl), "Vary": "Authorization"}
    if request.headers.get("if-none-match") == etag:
        return Response(status_code=304, headers=headers)
    return Response(body, media_type="application/json", headers=headers)


def private_json(data: Any) -> Response:
    body = json.dumps(jsonable_encoder(data), ensure_ascii=False).encode()
    return Response(body, media_type="application/json", headers={"Cache-Control": "private, no-store", "Vary": "Authorization"})


def public_json(request: Request, name: str, builder: Callable[[], Any], *, ttl: int | None = None) -> Response:
    ttl = ttl or settings.PUBLIC_CACHE_TTL
    if not settings.CACHE_ENABLED or not is_anonymous(request):
        return private_json(builder())
    key = cache_key(request, name)
    body = cache.get(key)
    if body is None:
        body = json.dumps(jsonable_encoder(builder()), ensure_ascii=False).encode()
        cache.put(key, body, ttl)
    return respond(request, body, ttl)
