"""
ক্যাশ কোর (ধাপ ৫) — Redis থাকলে Redis, না থাকলে প্রসেস-মেমোরি।

"এপক" কৌশল: প্রতিটি ক্যাশ-কী-তে একটা এপক নম্বর থাকে। পাবলিক কনটেন্ট (আর্টিকেল, ক্যাটাগরি,
ছবি, সেটিং…) বদলে commit হলে এপক বাড়ে (orm_events) — ফলে সব পুরোনো ক্যাশ একসাথে অচল।
আলাদা করে কোনো কী মুছতে হয় না। পুরোনো কী TTL-এ নিজে মরে।
"""
import logging
import threading
import time
from typing import Protocol

from app.core.config import settings

log = logging.getLogger("cache")
EPOCH_KEY = "cache:epoch"


class Backend(Protocol):
    def get(self, key: str) -> bytes | None: ...
    def set(self, key: str, value: bytes, ttl: int) -> None: ...
    def incr(self, key: str) -> int: ...
    def clear(self) -> None: ...


class MemoryBackend:
    def __init__(self) -> None:
        self._d: dict[str, tuple[bytes, float]] = {}
        self._lock = threading.Lock()

    def get(self, key: str) -> bytes | None:
        with self._lock:
            item = self._d.get(key)
            if not item:
                return None
            value, exp = item
            if exp and exp < time.time():
                self._d.pop(key, None)
                return None
            return value

    def set(self, key: str, value: bytes, ttl: int) -> None:
        with self._lock:
            if len(self._d) > 5000:  # মেমোরি ফুরানো ঠেকাতে মেয়াদোত্তীর্ণগুলো ঝাড়ু
                now = time.time()
                for k in [k for k, (_, e) in self._d.items() if e and e < now]:
                    self._d.pop(k, None)
            self._d[key] = (value, time.time() + ttl if ttl else 0)

    def incr(self, key: str) -> int:
        with self._lock:
            cur = int((self._d.get(key) or (b"0", 0))[0])
            self._d[key] = (str(cur + 1).encode(), 0)
            return cur + 1

    def clear(self) -> None:
        with self._lock:
            self._d.clear()


class RedisBackend:
    def __init__(self, client) -> None:
        self.r = client

    def get(self, key: str) -> bytes | None:
        return self.r.get(key)

    def set(self, key: str, value: bytes, ttl: int) -> None:
        self.r.set(key, value, ex=ttl or None)

    def incr(self, key: str) -> int:
        return int(self.r.incr(key))

    def clear(self) -> None:
        self.r.flushdb()


_backend: Backend | None = None
_lock = threading.Lock()


def _connect() -> Backend:
    try:
        import redis

        r = redis.Redis.from_url(settings.REDIS_URL, socket_connect_timeout=0.3, socket_timeout=0.5)
        r.ping()
        return RedisBackend(r)
    except Exception:
        log.warning("Redis পাওয়া যায়নি — ক্যাশ প্রসেস-মেমোরিতে চলছে (একাধিক ওয়ার্কারে ইনভ্যালিডেশন বিচ্ছিন্ন হবে)")
        return MemoryBackend()


def backend() -> Backend:
    global _backend
    if _backend is None:
        with _lock:
            if _backend is None:
                _backend = _connect()
    return _backend


def set_backend(b: Backend | None) -> None:
    """টেস্টে/বুটে ব্যাকএন্ড বদলাতে।"""
    global _backend
    _backend = b


def is_redis() -> bool:
    return isinstance(backend(), RedisBackend)


def _safe(fn, default=None):
    try:
        return fn()
    except Exception:
        log.exception("cache অপারেশন ব্যর্থ — ক্যাশ ছাড়াই চলছে")
        return default


def get(key: str) -> bytes | None:
    return _safe(lambda: backend().get(key))


def put(key: str, value: bytes, ttl: int) -> None:
    _safe(lambda: backend().set(key, value, ttl))


def epoch() -> int:
    raw = _safe(lambda: backend().get(EPOCH_KEY))
    return int(raw) if raw else 0


def bump_epoch() -> None:
    _safe(lambda: backend().incr(EPOCH_KEY))


def clear() -> None:
    _safe(lambda: backend().clear())
