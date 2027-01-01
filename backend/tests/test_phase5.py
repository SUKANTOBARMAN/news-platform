"""ধাপ ৫: ক্যাশ/ETag, ভিউ-ব্যাচ, CDN purge, Celery টাস্ক।"""
import fakeredis
import pytest

from app.core import cache
from app.core.config import settings
from app.models.article import Article
from app.models.taxonomy import Category
from app.models.user import User
from app.services import cdn, views

P = "/api/v1/public/articles"


def _article(db, slug="a1", status="published", headline="শিরোনাম"):
    c = db.query(Category).filter_by(slug="c").first()
    if not c:
        c = Category(name="c", slug="c")
        db.add(c)
        db.commit()
    from tests.conftest import make_user_with_roles
    u = db.query(User).filter_by(email="author@x.com").first() or make_user_with_roles(db, "author@x.com", [])
    a = Article(headline=headline, slug=slug, primary_category_id=c.id, status=status, created_by=u.id)
    db.add(a)
    db.commit()
    return a


def test_anonymous_list_has_etag_and_304(raw_client, db_session):
    _article(db_session)
    r = raw_client.get(f"{P}/")
    assert r.status_code == 200 and r.headers["etag"]
    assert "s-maxage" in r.headers["cache-control"] and "public" in r.headers["cache-control"]
    r2 = raw_client.get(f"{P}/", headers={"If-None-Match": r.headers["etag"]})
    assert r2.status_code == 304


def test_authorized_request_is_private(raw_client, db_session):
    from tests.conftest import make_user_with_roles, token_for
    _article(db_session)
    h = token_for(make_user_with_roles(db_session, "u@x.com", []))
    r = raw_client.get(f"{P}/", headers=h)
    assert r.status_code == 200 and "no-store" in r.headers["cache-control"]


def test_epoch_invalidation_on_new_article(raw_client, db_session):
    _article(db_session, "a1")
    assert len(raw_client.get(f"{P}/").json()) == 1
    _article(db_session, "a2", headline="দ্বিতীয়")  # commit → epoch বাড়ে
    assert len(raw_client.get(f"{P}/").json()) == 2


def test_cache_hit_serves_same_body(raw_client, db_session):
    _article(db_session)
    a = raw_client.get(f"{P}/").content
    b = raw_client.get(f"{P}/").content
    assert a == b


def test_article_detail_cached_and_view_counted(raw_client, db_session):
    art = _article(db_session)
    for _ in range(3):
        assert raw_client.get(f"{P}/{art.slug}").status_code == 200
    db_session.expire_all()
    assert db_session.get(Article, art.id).view_count == 3  # মেমোরি ব্যাকএন্ডে সরাসরি DB


def test_views_batched_with_redis(db_session):
    art = _article(db_session)
    cache.set_backend(cache.RedisBackend(fakeredis.FakeRedis(decode_responses=True)))
    for _ in range(5):
        views.record_view(db_session, art.id)
    db_session.expire_all()
    assert db_session.get(Article, art.id).view_count == 0  # এখনো জমা
    assert views.flush_views(db_session) == 1
    db_session.expire_all()
    assert db_session.get(Article, art.id).view_count == 5
    assert views.flush_views(db_session) == 0


def test_cache_epoch_with_redis():
    cache.set_backend(cache.RedisBackend(fakeredis.FakeRedis(decode_responses=True)))
    e1 = cache.epoch()
    cache.bump_epoch()
    assert cache.epoch() != e1


def test_cdn_urls_and_purge(monkeypatch):
    monkeypatch.setattr(settings, "CLOUDFLARE_ZONE_ID", "z")
    monkeypatch.setattr(settings, "CLOUDFLARE_API_TOKEN", "t")
    monkeypatch.setattr(settings, "PUBLIC_API_BASE", "https://x.com/api/v1/")
    urls = cdn.urls_for(["s1"])
    assert urls[0] == "https://x.com/api/v1/articles/s1" and len(urls) == 3

    class R:
        status = 200
        def __enter__(self): return self
        def __exit__(self, *a): return False

    monkeypatch.setattr(cdn.urllib.request, "urlopen", lambda *a, **k: R())
    cdn.sent.clear()
    assert cdn.purge([f"https://x.com/{i}" for i in range(65)]) is True
    assert [len(c) for c in cdn.sent] == [30, 30, 5]


def test_cdn_disabled_noop(monkeypatch):
    monkeypatch.setattr(settings, "CLOUDFLARE_ZONE_ID", "")
    assert cdn.purge(["https://x.com/a"]) is False


def test_celery_tasks_run_eagerly(monkeypatch):
    celery = pytest.importorskip("celery")
    from app import worker
    monkeypatch.setattr(settings, "CLOUDFLARE_ZONE_ID", "")
    assert worker.purge_cdn.apply(args=[["https://x.com/a"]]).get() is False
