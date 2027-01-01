"""এডিটর ধাপ ৪: @মেনশন, "এটাও পড়ুন" কার্ড, ফ্যাক্ট-চেক চিহ্ন।"""
import pytest

from app.models.article import Article
from app.models.marketing import Notification
from app.services import richtext
from tests.conftest import make_user_with_roles, token_for
from tests.test_editor_engine import E, _article, _cat

P = "/api/v1/public/articles"


def _fc_doc(status, key="k1"):
    return {"type": "doc", "content": [{"type": "paragraph", "content": [
        {"type": "text", "text": "দাবি", "marks": [{"type": "factCheck", "attrs": {"key": key, "status": status, "note": "সূত্র লাগবে", "by": "রহিম"}}]},
        {"type": "text", "text": " বাকি লেখা"}]}]}


def test_mention_notifies_and_returns_author_name(raw_client, db_session):
    admin = make_user_with_roles(db_session, "boss@x.com", ["super_admin"])
    ed = make_user_with_roles(db_session, "ed@x.com", ["section_editor"])
    other = make_user_with_roles(db_session, "reader@x.com", [])
    h = token_for(admin)
    aid = _article(raw_client, h, _cat(db_session))
    body = f"দেখুন @[ইডি](user:{ed.id}) এবং @[পাঠক](user:{other.id}) এবং নিজে @[আমি](user:{admin.id})"
    r = raw_client.post(f"{E}/{aid}/comments", headers=h, json={"comment_key": "c1", "body": body})
    assert r.status_code == 201 and r.json()["author_name"]
    notes = db_session.query(Notification).filter_by(type="EditorialMention").all()
    assert [n.user_id for n in notes] == [ed.id]  # সম্পাদকীয় অ্যাক্সেস নেই / নিজেকে নয়
    assert raw_client.post(f"{E}/{aid}/comments", headers=h, json={"comment_key": "c1", "body": "  "}).status_code == 400
    lst = raw_client.get(f"{E}/{aid}/comments", headers=h).json()
    assert lst[0]["author_name"]


def test_related_card_sanitize():
    ok = richtext.sanitize({"type": "doc", "content": [{"type": "relatedCard", "attrs": {"articleId": 5, "slug": "x", "headline": "শিরোনাম", "image": "/uploads/a.jpg", "evil": 1}}]})
    assert ok["content"][0]["attrs"] == {"articleId": 5, "slug": "x", "headline": "শিরোনাম", "image": "/uploads/a.jpg"}
    with pytest.raises(richtext.ContentError):
        richtext.sanitize({"type": "doc", "content": [{"type": "relatedCard", "attrs": {"articleId": "x"}}]})
    with pytest.raises(richtext.ContentError):
        richtext.sanitize({"type": "doc", "content": [{"type": "relatedCard", "attrs": {"articleId": 1, "image": "javascript:alert(1)"}}]})


def test_linkable_search_only_published(raw_client, db_session):
    admin = make_user_with_roles(db_session, "boss@x.com", ["super_admin"])
    h = token_for(admin)
    cat = _cat(db_session)
    a1 = _article(raw_client, h, cat, "pub-one")
    _article(raw_client, h, cat, "draft-one")
    art = db_session.get(Article, a1); art.status = "published"; db_session.commit()
    r = raw_client.get(f"{E}/search/linkable", headers=h, params={"q": "one"}).json()
    assert [x["slug"] for x in r] == ["pub-one"]


def test_factcheck_counts_blocks_publish_and_hidden_from_public(raw_client, db_session):
    admin = make_user_with_roles(db_session, "boss@x.com", ["super_admin"])
    h = token_for(admin)
    aid = _article(raw_client, h, _cat(db_session), "fc1")
    a = db_session.get(Article, aid)
    a.rich_content = richtext.sanitize(_fc_doc("pending")); a.status = "approved"; db_session.commit()
    assert richtext.count_factchecks(a.rich_content) == {"pending": 1, "verified": 0, "disputed": 0}
    r = raw_client.post(f"{E}/{aid}/publish", headers=h)
    assert r.status_code == 400 and "যাচাই" in r.json()["detail"]
    c = raw_client.get(f"{E}/{aid}/checklist", headers=h).json()
    assert any(i["code"] == "factcheck_pending" for i in c["items"])
    a.rich_content = richtext.sanitize(_fc_doc("disputed")); db_session.commit()
    assert raw_client.post(f"{E}/{aid}/publish", headers=h).status_code == 400
    a.rich_content = richtext.sanitize(_fc_doc("verified")); db_session.commit()
    r = raw_client.post(f"{E}/{aid}/publish", headers=h)
    assert r.status_code == 200, r.text
    pub = raw_client.get(f"{P}/fc1").json()
    assert "factCheck" not in str(pub["rich_content"]) and "সূত্র লাগবে" not in str(pub["rich_content"])
    assert "দাবি" in str(pub["rich_content"])
