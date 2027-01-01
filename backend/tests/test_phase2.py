"""ধাপ ২: ফিচার ইমেজ, মিডিয়া ভ্যারিয়েন্ট, slug রিডাইরেক্ট, SEO ফিড — এবং নিরাপত্তা-কঠোরকরণ।"""
import io
import os
from datetime import datetime, timedelta

import pytest
from PIL import Image

from app.core import ratelimit
from app.core.config import settings
from app.models.article import Article, ContentEmbargo
from app.models.taxonomy import Category
from app.models.user import User
from tests.conftest import make_user_with_roles, publish_via_workflow, token_for

E = "/api/v1/editorial"
P = "/api/v1/public"


def _png(w=1200, h=600) -> bytes:
    buf = io.BytesIO()
    Image.new("RGB", (w, h), (200, 30, 30)).save(buf, "PNG")
    return buf.getvalue()


@pytest.fixture()
def env(db_session):
    rep = make_user_with_roles(db_session, "rep@x.com", ["reporter"], is_journalist=True)
    rep2 = make_user_with_roles(db_session, "rep2@x.com", ["reporter"], is_journalist=True)
    ed = make_user_with_roles(db_session, "ed@x.com", ["section_editor"])
    cat = Category(name="দেশ", slug="desh", materialized_path="/1/")
    db_session.add(cat)
    db_session.commit()
    return dict(rep=rep, rep2=rep2, ed=ed, cat=cat.id, h1=token_for(rep), h2=token_for(rep2), he=token_for(ed))


def _article(c, h, cat, slug, **kw):
    r = c.post(f"{E}/articles/", headers=h, json={"headline": f"শিরোনাম {slug}", "slug": slug, "primary_category_id": cat, **kw})
    assert r.status_code == 201, r.text
    return r.json()["id"]


def _upload(c, h, data=None, name="p.png", mime="image/png"):
    return c.post(f"{E}/media/upload", headers=h, files={"file": (name, io.BytesIO(data or _png()), mime)})


# ───────── মিডিয়া ─────────


def test_upload_rejects_fake_image_and_ignores_client_extension(raw_client, env):
    h = env["h1"]
    r = _upload(raw_client, h, data=b"<script>alert(1)</script>", name="x.html", mime="image/png")
    assert r.status_code == 400
    ok = _upload(raw_client, h, name="evil.html")  # আসল PNG, কিন্তু নাম .html
    assert ok.status_code == 201
    assert ok.json()["file_path"].endswith(".png")


def test_upload_makes_webp_variants_and_usage_blocks_delete(raw_client, env, db_session):
    h, he = env["h1"], env["he"]
    m = _upload(raw_client, h).json()
    assert m["width"] == 1200 and m["height"] == 600
    assert set(m["variants"]) == {"400", "800", "1600"} or set(m["variants"]) == {"400", "800"}
    assert all(os.path.exists(p) for p in m["variants"].values())

    a = _article(raw_client, h, env["cat"], "img-a")
    r = raw_client.patch(f"{E}/articles/{a}", headers=h, json={"featured_image_id": m["id"], "featured_image_credit": "ছবি: রহিম"})
    assert r.status_code == 200
    assert raw_client.patch(f"{E}/articles/{a}", headers=h, json={"featured_image_id": 99999}).status_code == 404

    u = raw_client.get(f"{E}/media/{m['id']}/usage", headers=h).json()
    assert u["count"] == 1 and u["items"][0]["article_id"] == a
    assert raw_client.delete(f"{E}/media/{m['id']}", headers=h).status_code == 409

    # অন্যজন মিডিয়া বদলাতে পারে না, ডেস্ক পারে
    assert raw_client.patch(f"{E}/media/{m['id']}", headers=env["h2"], json={"alt_text": "x"}).status_code == 403
    assert raw_client.patch(f"{E}/media/{m['id']}", headers=he, json={"alt_text": "ডেস্ক"}).status_code == 200

    # সরালে মোছা যায়, ভ্যারিয়েন্ট ফাইলসহ
    raw_client.patch(f"{E}/articles/{a}", headers=h, json={"featured_image_id": None})
    paths = list(m["variants"].values())
    assert raw_client.delete(f"{E}/media/{m['id']}", headers=h).status_code == 204
    assert not any(os.path.exists(p) for p in paths)


def test_featured_image_in_public_list_detail_and_seo_sync(raw_client, env):
    h, he = env["h1"], env["he"]
    m = _upload(raw_client, h).json()
    a = _article(raw_client, h, env["cat"], "feat-1")
    # পুরনো পথ (SEO প্যানেল) এখনো কাজ করে এবং Article.featured_image_id-তে সিঙ্ক হয়
    raw_client.put(f"{E}/articles/{a}/seo", headers=h, json={"featured_image_asset_id": m["id"]})
    assert raw_client.get(f"{E}/articles/{a}", headers=h).json()["featured_image_id"] == m["id"]
    publish_via_workflow(raw_client, a, he)

    lst = raw_client.get(f"{P}/articles/").json()
    assert lst[0]["featured_image_url"] == f"/{m['file_path']}"
    det = raw_client.get(f"{P}/articles/feat-1").json()
    assert det["featured_image_url"] == f"/{m['file_path']}"
    assert det["featured_image_variants"]["400"].endswith(".webp")
    assert det["featured_image_width"] == 1200


# ───────── slug রিডাইরেক্ট ─────────


def test_slug_change_creates_redirect_only_when_published(raw_client, env):
    h, he = env["h1"], env["he"]
    d = _article(raw_client, h, env["cat"], "draft-old")
    assert raw_client.patch(f"{E}/articles/{d}", headers=h, json={"slug": "draft-new"}).status_code == 200
    assert raw_client.get(f"{P}/seo/redirect/draft-old").status_code == 404   # খসড়ায় রিডাইরেক্ট লাগে না

    a = _article(raw_client, h, env["cat"], "pub-old")
    other = _article(raw_client, h, env["cat"], "taken")
    publish_via_workflow(raw_client, a, he)
    assert raw_client.patch(f"{E}/articles/{a}", headers=he, json={"slug": "taken"}).status_code == 400
    assert raw_client.patch(f"{E}/articles/{a}", headers=he, json={"slug": "pub-new"}).status_code == 200
    assert raw_client.get(f"{P}/seo/redirect/pub-old").json() == {"slug": "pub-new"}
    assert raw_client.get(f"{P}/articles/pub-old").status_code == 404
    assert raw_client.get(f"{P}/articles/pub-new").status_code == 200
    # ভাগ-করা লিংক (share) পুরনো slug-এও কাজ করে
    assert raw_client.get("/share/pub-old").status_code == 200
    assert other


# ───────── SEO ফিড ─────────


def test_seo_feeds_meta_and_share(raw_client, env):
    h, he = env["h1"], env["he"]
    a = _article(raw_client, h, env["cat"], "seo-1", excerpt="সংক্ষিপ্ত বিবরণ & \"কোট\"")
    _article(raw_client, h, env["cat"], "never-published")
    publish_via_workflow(raw_client, a, he)

    robots = raw_client.get("/robots.txt")
    assert robots.status_code == 200 and "Sitemap:" in robots.text and "Disallow: /admin" in robots.text

    idx = raw_client.get("/sitemap.xml")
    assert idx.headers["content-type"].startswith("application/xml") and "sitemap-articles-1.xml" in idx.text
    arts = raw_client.get("/sitemap-articles-1.xml").text
    assert "/articles/seo-1" in arts and "never-published" not in arts
    assert raw_client.get("/sitemap-articles-9.xml").status_code == 404
    assert "/category/desh" in raw_client.get("/sitemap-static.xml").text

    news = raw_client.get("/news-sitemap.xml").text
    assert "<news:title>" in news and "seo-1" in news

    rss = raw_client.get("/rss.xml")
    assert rss.headers["content-type"].startswith("application/rss+xml")
    assert "&amp;" in rss.text and "seo-1" in rss.text
    assert "seo-1" in raw_client.get("/rss/desh.xml").text
    assert raw_client.get("/rss/nope.xml").status_code == 404

    meta = raw_client.get(f"{P}/seo/articles/seo-1").json()
    assert meta["canonical"].endswith("/articles/seo-1")
    assert meta["json_ld"]["@type"] == "NewsArticle" and meta["json_ld"]["isAccessibleForFree"] is True
    assert meta["og"]["og:type"] == "article" and meta["twitter"]["twitter:card"] == "summary"
    assert raw_client.get(f"{P}/seo/articles/never-published").status_code == 404

    share = raw_client.get("/share/seo-1")
    assert share.status_code == 200 and 'property="og:title"' in share.text and "application/ld+json" in share.text
    assert "&quot;" in share.text  # ক্যারেক্টার এস্কেপ ঠিক


def test_paywalled_meta_flag(raw_client, env):
    h, he = env["h1"], env["he"]
    a = _article(raw_client, h, env["cat"], "paid-1", is_paywalled=True)
    publish_via_workflow(raw_client, a, he)
    assert raw_client.get(f"{P}/seo/articles/paid-1").json()["json_ld"]["isAccessibleForFree"] is False


# ───────── পাবলিক ফাঁস বন্ধ ও সীমা ─────────


def test_unpublished_article_sub_resources_hidden_and_limits(raw_client, env):
    a = _article(raw_client, env["h1"], env["cat"], "secret-draft")
    for suffix in ("comments", "audio", "related"):
        assert raw_client.get(f"{P}/articles/secret-draft/{suffix}").status_code == 404
    assert raw_client.get(f"{P}/articles/", params={"limit": 100000}).status_code == 422
    assert raw_client.get(f"{P}/search/", params={"q": "ab", "limit": 100000}).status_code == 422
    assert a


def test_editorial_access_scoping(raw_client, env):
    a = _article(raw_client, env["h1"], env["cat"], "mine-1")
    assert raw_client.get(f"{E}/articles/{a}", headers=env["h2"]).status_code == 403      # অন্য সাংবাদিক
    assert raw_client.get(f"{E}/articles/{a}", headers=env["h1"]).status_code == 200
    assert raw_client.get(f"{E}/articles/{a}", headers=env["he"]).status_code == 200      # ডেস্ক
    assert [x["id"] for x in raw_client.get(f"{E}/articles/", headers=env["h2"]).json()] == []
    assert len(raw_client.get(f"{E}/articles/", headers=env["he"]).json()) == 1


# ───────── অথ কঠোরকরণ ─────────


def test_rate_limit_login_and_register(raw_client, monkeypatch):
    monkeypatch.setattr(settings, "RATE_LIMIT_ENABLED", True)
    ratelimit.reset_memory()
    body = {"email": "nobody@x.com", "password": "wrongpass1"}
    codes = [raw_client.post("/api/v1/auth/login", json=body).status_code for _ in range(12)]
    assert codes[:10] == [401] * 10 and codes[10:] == [429, 429]
    ratelimit.reset_memory()


def test_inactive_user_blocked_and_password_limits(raw_client, db_session):
    u = make_user_with_roles(db_session, "gone@x.com", [])
    tok = token_for(u)
    assert raw_client.get("/api/v1/user/profile/me", headers=tok).status_code == 200
    u.is_active = False
    db_session.commit()
    assert raw_client.get("/api/v1/user/profile/me", headers=tok).status_code == 401
    r = raw_client.post("/api/v1/auth/login", json={"email": "gone@x.com", "password": "testpass123"})
    assert r.status_code == 403

    long_pw = "a" * 73
    r = raw_client.post("/api/v1/auth/register", json={"first_name": "A", "last_name": "B", "email": "lp@x.com", "password": long_pw})
    assert r.status_code == 422


# ───────── শিডিউলার ─────────


def test_scheduler_records_history_and_respects_embargo(raw_client, env, db_session):
    from app.services.scheduler import publish_due_articles

    h, he = env["h1"], env["he"]
    ids = []
    for slug in ("sch-ok", "sch-embargo"):
        a = _article(raw_client, h, env["cat"], slug)
        for to in ("in_review", "approved"):
            raw_client.post(f"{E}/articles/{a}/transition", headers=he, params={"new_status": to})
        ids.append(a)
    past = datetime.utcnow() - timedelta(minutes=5)
    for a in ids:
        art = db_session.get(Article, a)
        art.status, art.scheduled_at = "scheduled", past
    db_session.add(ContentEmbargo(article_id=ids[1], embargo_until=datetime.utcnow() + timedelta(hours=2), reason="test", created_by=env["ed"].id))
    db_session.commit()

    assert publish_due_articles(db_session) == 1
    db_session.expire_all()
    assert db_session.get(Article, ids[0]).status == "published"
    assert db_session.get(Article, ids[1]).status == "scheduled"
    hist = raw_client.get(f"{E}/articles/{ids[0]}/history", headers=he).json()
    assert hist[0]["to_status"] == "published" and "স্বয়ংক্রিয়" in hist[0]["note"]


def test_production_config_guard():
    from pydantic import ValidationError
    from app.core.config import Settings

    with pytest.raises(ValidationError):
        Settings(APP_ENV="production", SECRET_KEY="short", DATABASE_URL="sqlite://", DEBUG=False)
    with pytest.raises(ValidationError):
        Settings(APP_ENV="production", SECRET_KEY="x" * 40, DATABASE_URL="sqlite://", DEBUG=True)
    Settings(APP_ENV="production", SECRET_KEY="x" * 40, DATABASE_URL="sqlite://", DEBUG=False)


def test_seo_partial_update_keeps_other_fields_and_featured_can_be_removed(raw_client, env):
    """পুরনো বাগ: শুধু meta_title সেভ করলে বাকি সব মুছে যেত।"""
    h = env["h1"]
    m = _upload(raw_client, h).json()
    a = _article(raw_client, h, env["cat"], "seo-partial")
    raw_client.put(f"{E}/articles/{a}/seo", headers=h, json={"meta_title": "T", "meta_description": "D", "featured_image_asset_id": m["id"], "google_news_standout": True})
    raw_client.put(f"{E}/articles/{a}/seo", headers=h, json={"meta_title": "T2"})
    seo = raw_client.get(f"{E}/articles/{a}/seo", headers=h).json()
    assert seo["meta_title"] == "T2" and seo["meta_description"] == "D"
    assert seo["featured_image_asset_id"] == m["id"] and seo["google_news_standout"] is True
    # স্পষ্টভাবে null পাঠালে সরে যায়, Article-এও
    raw_client.put(f"{E}/articles/{a}/seo", headers=h, json={"featured_image_asset_id": None})
    assert raw_client.get(f"{E}/articles/{a}", headers=h).json()["featured_image_id"] is None
