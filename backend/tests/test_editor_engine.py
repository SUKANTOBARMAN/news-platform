"""এডিটর ইঞ্জিন: কনটেন্ট যাচাই, শব্দ গণনা, ভার্সন-চেক, লক, অটো-রিভিশন, চেকলিস্ট।"""
from datetime import timedelta

import pytest

from app.models.article import ArticleRevision, EditorialLock
from app.services import richtext
from tests.conftest import make_user_with_roles, token_for

E = "/api/v1/editorial/articles"


def doc(*paras):
    return {"type": "doc", "content": [
        {"type": "paragraph", "content": [{"type": "text", "text": t}]} for t in paras]}


def _cat(db):
    from app.models.taxonomy import Category
    c = Category(name="c", slug="c")
    db.add(c); db.commit()
    return c.id


def _article(raw_client, h, cat, slug="a1"):
    r = raw_client.post(E + "/", headers=h, json={"headline": "শিরোনাম", "slug": slug, "primary_category_id": cat})
    assert r.status_code == 201, r.text
    return r.json()["id"]


def _setup(db):
    u = make_user_with_roles(db, "rep@x.com", ["reporter"])
    return u, token_for(u)


# ── সার্ভিস ──

def test_sanitize_accepts_normal_and_strips_unknown_attrs():
    d = {"type": "doc", "content": [{"type": "paragraph", "attrs": {"evil": 1, "textAlign": "center"},
         "content": [{"type": "text", "text": "হ্যালো", "marks": [{"type": "bold"}]}]}]}
    out = richtext.sanitize(d)
    assert out["content"][0]["attrs"] == {"textAlign": "center"}
    assert out["content"][0]["content"][0]["marks"] == [{"type": "bold"}]


@pytest.mark.parametrize("bad", [
    {"type": "doc", "content": [{"type": "script"}]},
    {"type": "doc", "content": [{"type": "paragraph", "content": [
        {"type": "text", "text": "x", "marks": [{"type": "link", "attrs": {"href": "javascript:alert(1)"}}]}]}]},
    {"type": "doc", "content": [{"type": "socialEmbed", "attrs": {"url": "https://evil.example/x"}}]},
    {"type": "doc", "content": [{"type": "socialEmbed", "attrs": {"url": "javascript:alert(1)"}}]},
    {"type": "doc", "content": [{"type": "youtube", "attrs": {"src": "https://evil.example/v"}}]},
    {"type": "doc", "content": [{"type": "articleImage", "attrs": {"src": "data:text/html;base64,AAAA"}}]},
    {"type": "paragraph"},
])
def test_sanitize_rejects_dangerous(bad):
    with pytest.raises(richtext.ContentError):
        richtext.sanitize(bad)


def test_sanitize_link_and_embeds_ok():
    d = {"type": "doc", "content": [
        {"type": "paragraph", "content": [{"type": "text", "text": "লিংক", "marks": [{"type": "link", "attrs": {"href": "https://a.com/x", "target": "_blank"}}]}]},
        {"type": "socialEmbed", "attrs": {"url": "https://x.com/u/status/1", "platform": "twitter"}},
        {"type": "youtube", "attrs": {"src": "https://www.youtube.com/watch?v=abc"}},
        {"type": "articleImage", "attrs": {"src": "/uploads/a.png", "alt": "ছবি"}},
    ]}
    out = richtext.sanitize(d)
    assert out["content"][0]["content"][0]["marks"][0]["attrs"]["rel"].startswith("noopener")


def test_depth_limit():
    n = {"type": "paragraph"}
    for _ in range(40):
        n = {"type": "blockquote", "content": [n]}
    with pytest.raises(richtext.ContentError):
        richtext.sanitize({"type": "doc", "content": [n]})


def test_bengali_word_count_and_reading_time():
    d = doc("আজ রাজধানীতে ভারী বৃষ্টি হয়েছে।", "আবহাওয়া অধিদপ্তর জানিয়েছে")
    words, mins = richtext.stats(d)
    assert words == 8 and mins == 1
    assert richtext.stats(None) == (0, 0)


def test_checklist_flags():
    d = {"type": "doc", "content": [
        {"type": "heading", "attrs": {"level": 1}, "content": []},
        {"type": "articleImage", "attrs": {"src": "/u.png", "alt": ""}},
    ]}
    items = richtext.checklist(d, headline="", has_featured_image=False, has_category=True, seo_description=None, excerpt=None)
    codes = {i["code"] for i in items}
    assert {"headline_empty", "body_empty", "image_alt_missing", "heading_empty", "heading_h1", "featured_image_missing"} <= codes


# ── API ──

def test_patch_validates_and_computes_stats(raw_client, db_session):
    cat = _cat(db_session); _, h = _setup(db_session)
    a = _article(raw_client, h, cat)
    bad = {"type": "doc", "content": [{"type": "paragraph", "content": [
        {"type": "text", "text": "x", "marks": [{"type": "link", "attrs": {"href": "javascript:alert(1)"}}]}]}]}
    r = raw_client.patch(f"{E}/{a}", headers=h, json={"rich_content": bad})
    assert r.status_code == 422 and "প্রোটোকল" in r.json()["detail"]
    r = raw_client.patch(f"{E}/{a}", headers=h, json={"rich_content": doc("এক দুই তিন চার পাঁচ")})
    assert r.status_code == 200
    j = r.json()
    assert j["word_count"] == 5 and j["reading_time_minutes"] == 1 and j["rich_content_version"] == 1


def test_version_conflict(raw_client, db_session):
    cat = _cat(db_session); _, h = _setup(db_session)
    a = _article(raw_client, h, cat)
    r1 = raw_client.patch(f"{E}/{a}", headers=h, json={"rich_content": doc("এক"), "expected_version": 0})
    assert r1.status_code == 200 and r1.json()["rich_content_version"] == 1
    stale = raw_client.patch(f"{E}/{a}", headers=h, json={"rich_content": doc("দুই"), "expected_version": 0})
    assert stale.status_code == 409 and stale.headers["x-current-version"] == "1"
    ok = raw_client.patch(f"{E}/{a}", headers=h, json={"rich_content": doc("দুই"), "expected_version": 1})
    assert ok.status_code == 200 and ok.json()["rich_content_version"] == 2
    # একই কনটেন্ট আবার পাঠালে সংস্করণ বাড়ে না
    same = raw_client.patch(f"{E}/{a}", headers=h, json={"rich_content": doc("দুই"), "expected_version": 2})
    assert same.json()["rich_content_version"] == 2


def test_lock_enforced_for_others(raw_client, db_session):
    from datetime import datetime, timezone
    cat = _cat(db_session); u, h = _setup(db_session)
    other = make_user_with_roles(db_session, "o@x.com", ["section_editor"])
    a = _article(raw_client, h, cat)
    db_session.add(EditorialLock(article_id=a, locked_by_user_id=other.id,
                                 expires_at=datetime.now(timezone.utc).replace(tzinfo=None) + timedelta(minutes=5)))
    db_session.commit()
    r = raw_client.patch(f"{E}/{a}", headers=h, json={"rich_content": doc("এক")})
    assert r.status_code == 409 and "এডিট করছেন" in r.json()["detail"]
    # শিরোনাম বদল লকে আটকায় না
    assert raw_client.patch(f"{E}/{a}", headers=h, json={"kicker": "k"}).status_code == 200


def test_auto_revision_throttled(raw_client, db_session):
    cat = _cat(db_session); _, h = _setup(db_session)
    a = _article(raw_client, h, cat)
    raw_client.patch(f"{E}/{a}", headers=h, json={"rich_content": doc("এক")})      # আগে কিছু ছিল না → স্ন্যাপশট নেই
    raw_client.patch(f"{E}/{a}", headers=h, json={"rich_content": doc("দুই")})     # প্রথম অটো-রিভিশন
    raw_client.patch(f"{E}/{a}", headers=h, json={"rich_content": doc("তিন")})     # ৫ মিনিটের মধ্যে → নয়
    revs = db_session.query(ArticleRevision).filter_by(article_id=a).all()
    assert len(revs) == 1 and revs[0].revision_type == "auto"
    assert revs[0].diff_data["rich_content"]["content"][0]["content"][0]["text"] == "এক"
    # রিভিশনের সময় পিছিয়ে দিলে আবার নেয়
    revs[0].created_at -= timedelta(minutes=10); db_session.commit()
    raw_client.patch(f"{E}/{a}", headers=h, json={"rich_content": doc("চার")})
    assert db_session.query(ArticleRevision).filter_by(article_id=a).count() == 2


def test_checklist_endpoint(raw_client, db_session):
    cat = _cat(db_session); _, h = _setup(db_session)
    a = _article(raw_client, h, cat)
    r = raw_client.get(f"{E}/{a}/checklist", headers=h).json()
    assert r["ok"] is False and any(i["code"] == "body_empty" for i in r["items"])
    long = doc(*["রাজধানীর বিভিন্ন এলাকায় আজ সকাল থেকে ভারী বৃষ্টি শুরু হয়েছে এবং জনজীবন বিপর্যস্ত"] * 12)
    raw_client.patch(f"{E}/{a}", headers=h, json={"rich_content": long})
    r = raw_client.get(f"{E}/{a}/checklist", headers=h).json()
    assert r["ok"] is True and r["words"] > 120


def test_rollback_restores_and_bumps_version(raw_client, db_session):
    cat = _cat(db_session); _, h = _setup(db_session)
    a = _article(raw_client, h, cat)
    raw_client.patch(f"{E}/{a}", headers=h, json={"rich_content": doc("এক")})
    snap = raw_client.post(f"{E}/{a}/revisions", headers=h, json={"revision_reason": "x"}).json()
    raw_client.patch(f"{E}/{a}", headers=h, json={"rich_content": doc("দুই")})
    r = raw_client.post(f"{E}/{a}/revisions/{snap['id']}/rollback", headers=h)
    assert r.status_code == 200 and r.json()["rich_content"]["content"][0]["content"][0]["text"] == "এক"
    assert r.json()["rich_content_version"] == 3


def test_image_width_and_align_sanitized():
    from app.services import richtext
    doc = {"type": "doc", "content": [
        {"type": "articleImage", "attrs": {"src": "/media/a.jpg", "align": "left", "width": 500}},
        {"type": "articleImage", "attrs": {"src": "/media/b.jpg", "align": "bogus", "width": "50"}},
        {"type": "articleImage", "attrs": {"src": "/media/c.jpg", "width": 3}},
    ]}
    out = richtext.sanitize(doc)
    a, b, c = (n["attrs"] for n in out["content"])
    assert a["align"] == "left" and a["width"] == 100
    assert "align" not in b and "width" not in b
    assert c["width"] == 20


def _sdoc():
    return {"type": "doc", "content": [{"type": "paragraph", "content": [
        {"type": "text", "text": "পুরনো ", "marks": [{"type": "suggestionDelete", "attrs": {"authorId": 3, "authorName": "রহিম", "at": "2026-12-28T10:00:00Z", "x": 1}}]},
        {"type": "text", "text": "নতুন লেখা", "marks": [{"type": "suggestionAdd", "attrs": {"authorId": "bad"}}]},
    ]}]}


def test_suggestion_marks_sanitized_and_excluded_from_text():
    out = richtext.sanitize(_sdoc())
    m0 = out["content"][0]["content"][0]["marks"][0]
    assert m0["type"] == "suggestionDelete" and "x" not in m0["attrs"] and m0["attrs"]["authorId"] == 3
    assert "authorId" not in out["content"][0]["content"][1]["marks"][0].get("attrs", {})
    assert richtext.count_suggestions(out) == 2
    assert "পুরনো" not in richtext.extract_text(out) and "নতুন লেখা" in richtext.extract_text(out)


def test_publish_blocked_with_pending_suggestions(raw_client, db_session):
    from app.models.article import Article
    ed = make_user_with_roles(db_session, "ed@x.com", ["super_admin"])
    h = token_for(ed)
    aid = _article(raw_client, h, _cat(db_session))
    a = db_session.get(Article, aid)
    a.rich_content = richtext.sanitize(_sdoc()); a.status = "approved"
    db_session.commit()
    r = raw_client.post(f"{E}/{aid}/publish", headers=h)
    assert r.status_code == 400 and "প্রস্তাব" in r.json()["detail"]
    c = raw_client.get(f"{E}/{aid}/checklist", headers=h).json()
    assert not c["ok"] and any(i["code"] == "suggestions_pending" for i in c["items"])
