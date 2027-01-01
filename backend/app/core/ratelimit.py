"""সরল রেট-লিমিট (ফিক্সড উইন্ডো) — Redis থাকলে Redis, না থাকলে প্রসেস-মেমোরি।

ব্যবহার: dependencies=[Depends(rate_limit("login", 10, 300))]  → ৫ মিনিটে সর্বোচ্চ ১০ বার (প্রতি IP)।
brute-force (লগইন/OTP) ও স্প্যাম রেজিস্ট্রেশন ঠেকাতে। .env-এ RATE_LIMIT_ENABLED=false দিলে বন্ধ।
"""
import threading
import time

from fastapi import HTTPException, Request

from app.core.config import settings

_mem: dict[str, tuple[int, float]] = {}
_lock = threading.Lock()
_redis = None
_redis_checked = False


def _get_redis():
    global _redis, _redis_checked
    if _redis_checked:
        return _redis
    _redis_checked = True
    if settings.APP_ENV == "test":
        return None
    try:
        import redis

        r = redis.Redis.from_url(settings.REDIS_URL, socket_connect_timeout=0.3, socket_timeout=0.3)
        r.ping()
        _redis = r
    except Exception:
        _redis = None
    return _redis


def _hit(key: str, window: int) -> int:
    r = _get_redis()
    if r is not None:
        try:
            pipe = r.pipeline()
            pipe.incr(key)
            pipe.expire(key, window, nx=True)
            return int(pipe.execute()[0])
        except Exception:
            pass
    now = time.time()
    with _lock:
        count, reset = _mem.get(key, (0, now + window))
        if now >= reset:
            count, reset = 0, now + window
        count += 1
        _mem[key] = (count, reset)
        if len(_mem) > 20000:  # মেমোরি ফুরানো ঠেকাতে পুরনোগুলো ঝাড়ু
            for k in [k for k, (_, rs) in _mem.items() if rs < now]:
                _mem.pop(k, None)
        return count


def reset_memory() -> None:
    with _lock:
        _mem.clear()


def client_ip(request: Request) -> str:
    fwd = request.headers.get("x-forwarded-for")
    if fwd:
        return fwd.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


def rate_limit(name: str, limit: int, window_seconds: int):
    def dep(request: Request) -> None:
        if not settings.RATE_LIMIT_ENABLED:
            return
        count = _hit(f"rl:{name}:{client_ip(request)}", window_seconds)
        if count > limit:
            raise HTTPException(
                status_code=429,
                detail="অনেকবার চেষ্টা হয়েছে — কিছুক্ষণ পর আবার চেষ্টা করুন",
                headers={"Retry-After": str(window_seconds)},
            )

    return dep
