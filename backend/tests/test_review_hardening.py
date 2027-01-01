"""রিভিউ ওয়ার্কফ্লো কঠোরকরণ: প্রকাশ-পথ, স্ব-অনুমোদন, এডিট-লক, জমার শর্ত, নোটিফিকেশন।"""
from datetime import timedelta

from app.models.marketing import Notification
from tests.conftest import make_user_with_roles, token_for

E = "/api/v1/editorial/articles"


def _mk(raw_client, h, cat_id, slug="a1", **kw):
    body = {"headline": "শিরোনাম", "slug": slug, "primary_category_id": cat_id, "rich_content": {"type": "doc", "content": [{"type": "paragraph"}]}}
    body.update(kw)
    content = body.pop("rich_content")
    r = raw_client.post(E + "/", headers=h, json=body)
    assert r.status_code == 201, r.text
    aid = r.json()["id"]
    assert raw_client.patch(f"{E}/{aid}", headers=h, json={"rich_content": content}).status_code == 200
    return aid


def _cat(db):
    from app.models.taxonomy import Category
    c = Category(name="c", slug="c")
    db.add(c)
    db.commit()
    return c.id


def _setup(db):
    rep = make_user_with_roles(db, "rep@x.com", ["reporter"])
    ed = make_user_with_roles(db, "ed@x.com", ["section_editor"])
    return rep, ed, token_for(rep), token_for(ed)


def test_transition_cannot_publish_or_schedule(raw_client, db_session):
    cat = _cat(db_session)
    rep, ed, hr, he = _setup(db_session)
    a = _mk(raw_client, hr, cat)
    raw_client.post(f"{E}/{a}/submit-for-review", headers=hr)
    assert raw_client.post(f"{E}/{a}/transition", headers=he, params={"new_status": "approved"}).status_code == 200
    for to in ("published", "scheduled"):
        r = raw_client.post(f"{E}/{a}/transition", headers=he, params={"new_status": to})
        assert r.status_code == 400
    # সঠিক পথে প্রকাশ: published_at বসে
    r = raw_client.post(f"{E}/{a}/publish", headers=he)
    assert r.status_code == 200 and r.json()["published_at"]


def test_review_only_role_cannot_publish_via_transition(raw_client, db_session):
    cat = _cat(db_session)
    rep, ed, hr, he = _setup(db_session)
    from app.models.user import Permission, Role
    role = Role(name="reviewer_only")
    role.permissions = list(db_session.query(Permission).filter(Permission.name.in_(["editorial.access", "articles.review"])))
    db_session.add(role)
    db_session.commit()
    u = make_user_with_roles(db_session, "ro@x.com", [])
    u.roles.append(role)
    db_session.commit()
    a = _mk(raw_client, hr, cat)
    raw_client.post(f"{E}/{a}/submit-for-review", headers=hr)
    hu = token_for(u)
    assert raw_client.post(f"{E}/{a}/transition", headers=hu, params={"new_status": "approved"}).status_code == 200
    assert raw_client.post(f"{E}/{a}/transition", headers=hu, params={"new_status": "published"}).status_code == 400
    assert raw_client.post(f"{E}/{a}/publish", headers=hu).status_code == 403


def test_no_self_approval(raw_client, db_session):
    cat = _cat(db_session)
    ed = make_user_with_roles(db_session, "e1@x.com", ["section_editor"])
    other = make_user_with_roles(db_session, "e2@x.com", ["section_editor"])
    h1, h2 = token_for(ed), token_for(other)
    a = _mk(raw_client, h1, cat)
    assert raw_client.post(f"{E}/{a}/submit-for-review", headers=h1).status_code == 200
    r = raw_client.post(f"{E}/{a}/transition", headers=h1, params={"new_status": "approved"})
    assert r.status_code == 403
    assert raw_client.post(f"{E}/{a}/transition", headers=h2, params={"new_status": "approved"}).status_code == 200


def test_author_locked_after_submit_until_returned(raw_client, db_session):
    cat = _cat(db_session)
    rep, ed, hr, he = _setup(db_session)
    a = _mk(raw_client, hr, cat)
    assert raw_client.patch(f"{E}/{a}", headers=hr, json={"headline": "নতুন"}).status_code == 200
    raw_client.post(f"{E}/{a}/submit-for-review", headers=hr)
    assert raw_client.patch(f"{E}/{a}", headers=hr, json={"headline": "চুপিচুপি"}).status_code == 409
    assert raw_client.post(f"{E}/{a}/blocks", headers=hr, json={"block_type": "paragraph", "content": {"text": "x"}, "sort_order": 1}).status_code == 409
    # এডিটর (edit_any) বদলাতে পারেন
    assert raw_client.patch(f"{E}/{a}", headers=he, json={"headline": "সম্পাদিত"}).status_code == 200
    # ফেরত পাঠালে আবার পারেন
    raw_client.post(f"{E}/{a}/transition", headers=he, params={"new_status": "draft", "note": "সূত্র দিন"})
    assert raw_client.patch(f"{E}/{a}", headers=hr, json={"headline": "ঠিক করা"}).status_code == 200


def test_submit_requires_minimum_content(raw_client, db_session):
    cat = _cat(db_session)
    rep, ed, hr, he = _setup(db_session)
    r = raw_client.post(E + "/", headers=hr, json={"headline": "শিরোনাম", "slug": "empty", "primary_category_id": cat})
    a = r.json()["id"]
    r = raw_client.post(f"{E}/{a}/submit-for-review", headers=hr)
    assert r.status_code == 422 and "বিষয়বস্তু" in r.json()["detail"]
    raw_client.patch(f"{E}/{a}", headers=hr, json={"rich_content": {"type": "doc", "content": [{"type": "paragraph"}]}})
    assert raw_client.post(f"{E}/{a}/submit-for-review", headers=hr).status_code == 200


def test_notifications_flow(raw_client, db_session):
    cat = _cat(db_session)
    rep, ed, hr, he = _setup(db_session)
    a = _mk(raw_client, hr, cat)
    raw_client.post(f"{E}/{a}/submit-for-review", headers=hr)
    q = lambda uid: [n.type for n in db_session.query(Notification).filter_by(user_id=uid)]
    assert "ArticleSubmitted" in q(ed.id) and q(rep.id) == []
    raw_client.post(f"{E}/{a}/transition", headers=he, params={"new_status": "approved"})
    raw_client.post(f"{E}/{a}/publish", headers=he)
    assert q(rep.id) == ["ArticleStatusChanged", "ArticlePublished"]
    # ফেরত — কারণসহ নোটিফিকেশন
    b = _mk(raw_client, hr, cat, slug="b1")
    raw_client.post(f"{E}/{b}/submit-for-review", headers=hr)
    raw_client.post(f"{E}/{b}/transition", headers=he, params={"new_status": "draft", "note": "সূত্র যোগ করুন"})
    last = db_session.query(Notification).filter_by(user_id=rep.id).order_by(Notification.id.desc()).first()
    assert last.title == "আপনার লেখা ফেরত পাঠানো হয়েছে" and last.body == "সূত্র যোগ করুন"


def test_assigned_editor_gets_the_submission(raw_client, db_session):
    cat = _cat(db_session)
    rep, ed, hr, he = _setup(db_session)
    ed2 = make_user_with_roles(db_session, "ed2@x.com", ["section_editor"])
    a = _mk(raw_client, hr, cat)
    raw_client.post(f"{E}/{a}/assign-editor", headers=he, params={"editor_id": ed2.id})
    raw_client.post(f"{E}/{a}/submit-for-review", headers=hr)
    assert db_session.query(Notification).filter_by(user_id=ed2.id).count() == 1
    assert db_session.query(Notification).filter_by(user_id=ed.id).count() == 0
