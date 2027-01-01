"""সোশ্যাল/মিডিয়া এমবেড: লিংক-পার্সিং, রেজল্ভ (নেটওয়ার্ক মক), স্যানিটাইজ, চেকলিস্ট।"""
import httpx
import pytest

from app.core.config import settings
from app.services import oembed, richtext
from tests.conftest import make_user_with_roles, token_for


@pytest.mark.parametrize("url,prov,eid", [
    ("https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=5", "youtube", "dQw4w9WgXcQ"),
    ("https://youtu.be/dQw4w9WgXcQ", "youtube", "dQw4w9WgXcQ"),
    ("https://youtube.com/shorts/dQw4w9WgXcQ", "youtube", "dQw4w9WgXcQ"),
    ("https://vimeo.com/76979871", "vimeo", "76979871"),
    ("https://open.spotify.com/intl-bn/track/4uLU6hMCjMI75M1A2tKUQC", "spotify", "track/4uLU6hMCjMI75M1A2tKUQC"),
    ("https://twitter.com/user/status/1234567890", "twitter", "1234567890"),
    ("https://x.com/user/status/1234567890?s=20", "twitter", "1234567890"),
    ("https://www.instagram.com/reel/Cabc123xyz/", "instagram", "reel/Cabc123xyz"),
    ("https://www.tiktok.com/@user/video/7123456789012345678", "tiktok", "7123456789012345678"),
    ("https://www.facebook.com/page/posts/123", "facebook", ""),
])
def test_parse_known(url, prov, eid):
    p = oembed.parse_url(url)
    assert p and p.provider == prov and p.embed_id == eid and p.url.startswith("https://")


@pytest.mark.parametrize("url", [
    "javascript:alert(1)", "https://evil.com/watch?v=dQw4w9WgXcQ", "https://youtube.com.evil.com/watch?v=dQw4w9WgXcQ",
    "https://user:pw@youtube.com/watch?v=dQw4w9WgXcQ", "https://youtube.com/watch?v=short", "ftp://x.com/a/status/1",
    "https://x.com/user", "https://127.0.0.1/status/1",
])
def test_parse_rejects(url):
    assert oembed.parse_url(url) is None


def _client(handler):
    return httpx.Client(transport=httpx.MockTransport(handler))


def test_resolve_youtube_ok():
    oembed._cache.clear()
    def h(req):
        assert req.url.host == "www.youtube.com" and req.url.path == "/oembed"
        return httpx.Response(200, json={"title": "বাজেট", "author_name": "নমুনা", "thumbnail_url": "https://i.ytimg.com/vi/x/hq.jpg", "html": "<iframe src='evil'>"})
    r = oembed.resolve("https://youtu.be/dQw4w9WgXcQ", client=_client(h))
    assert r["status"] == "ok" and r["title"] == "বাজেট" and r["author"] == "নমুনা" and "html" not in r


def test_resolve_twitter_text_from_html_and_strips_tags():
    oembed._cache.clear()
    h = lambda req: httpx.Response(200, json={"author_name": "নমুনা", "html": "<blockquote><p>হ্যালো <b>বিশ্ব</b></p>&mdash; X</blockquote><script>x</script>"})
    r = oembed.resolve("https://x.com/u/status/12345", client=_client(h))
    assert "<" not in r["title"] and "হ্যালো বিশ্ব" in r["title"]


def test_resolve_broken_and_failure():
    oembed._cache.clear()
    r = oembed.resolve("https://vimeo.com/123456", client=_client(lambda q: httpx.Response(404)))
    assert r["status"] == "broken"
    oembed._cache.clear()
    r = oembed.resolve("https://vimeo.com/123457", client=_client(lambda q: (_ for _ in ()).throw(httpx.ConnectError("x"))))
    assert r["status"] == "unchecked"


def test_facebook_without_token_is_unchecked(monkeypatch):
    oembed._cache.clear()
    monkeypatch.setattr(settings, "META_APP_ID", "")
    r = oembed.resolve("https://www.facebook.com/page/posts/123")
    assert r["ok"] and r["status"] == "unchecked" and r["provider"] == "facebook"


def test_facebook_with_token_uses_graph(monkeypatch):
    oembed._cache.clear()
    monkeypatch.setattr(settings, "META_APP_ID", "1")
    monkeypatch.setattr(settings, "META_APP_SECRET", "s")
    seen = {}
    def h(req):
        seen["host"], seen["path"] = req.url.host, req.url.path
        return httpx.Response(200, json={"author_name": "পেজ", "html": "<div>পোস্ট</div>"})
    r = oembed.resolve("https://www.facebook.com/page/posts/123", client=_client(h))
    assert seen["host"] == "graph.facebook.com" and seen["path"].endswith("oembed_post") and r["status"] == "ok"


def test_unknown_link():
    r = oembed.resolve("https://example.com/page")
    assert r["ok"] is False and r["provider"] == "link"


def test_sanitizer_derives_platform_from_url_and_drops_html():
    doc = {"type": "doc", "content": [{"type": "socialEmbed", "attrs": {
        "url": "https://youtu.be/dQw4w9WgXcQ", "platform": "facebook", "embedId": "<script>", "title": "T" * 999,
        "html": "<script>alert(1)</script>", "thumbnail": "https://i.ytimg.com/x.jpg", "status": "weird"}}]}
    a = richtext.sanitize(doc)["content"][0]["attrs"]
    assert a["platform"] == "youtube" and a["embedId"] == "dQw4w9WgXcQ" and a["url"].startswith("https://www.youtube.com/")
    assert "html" not in a and len(a["title"]) == 300 and a["status"] == "unchecked"
    with pytest.raises(richtext.ContentError):
        richtext.sanitize({"type": "doc", "content": [{"type": "socialEmbed", "attrs": {"url": "https://evil.com/x"}}]})
    with pytest.raises(richtext.ContentError):
        richtext.sanitize({"type": "doc", "content": [{"type": "socialEmbed", "attrs": {"url": "https://youtu.be/dQw4w9WgXcQ", "thumbnail": "http://x.com/a.jpg"}}]})


def test_checklist_flags_broken_embed():
    doc = richtext.sanitize({"type": "doc", "content": [{"type": "socialEmbed", "attrs": {"url": "https://vimeo.com/123456", "status": "broken"}}]})
    items = richtext.checklist(doc, headline="শিরোনাম", has_featured_image=True, has_category=True, seo_description=None, excerpt=None)
    assert any(i.get("code") == "embed_broken" for i in items)


def test_resolve_endpoint_requires_login(raw_client, db_session, monkeypatch):
    oembed._cache.clear()
    assert raw_client.post("/api/v1/editorial/embeds/resolve", json={"url": "https://vimeo.com/123456"}).status_code == 401
    u = make_user_with_roles(db_session, "r@x.com", ["reporter"])
    real = httpx.Client
    monkeypatch.setattr(oembed.httpx, "Client", lambda **k: real(transport=httpx.MockTransport(lambda q: httpx.Response(200, json={"title": "ভিডিও"}))))
    r = raw_client.post("/api/v1/editorial/embeds/resolve", headers=token_for(u), json={"url": "https://vimeo.com/123456"})
    assert r.status_code == 200 and r.json()["title"] == "ভিডিও"
