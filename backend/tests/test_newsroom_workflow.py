"""ধাপ ১: নিউজরুম ওয়ার্কফ্লো — সামারি, পেজিনেশন, ইতিহাস, আনপাবলিশ, ব্লক U, অ্যাসাইনমেন্ট/পিচ/ডেস্ক CRUD।"""
from datetime import datetime, timedelta

from app.models.taxonomy import Category
from tests.conftest import make_user_with_roles, token_for

E = "/api/v1/editorial"


def _setup(db):
    rep = make_user_with_roles(db, "rep@x.com", ["reporter"], is_journalist=True)
    rep2 = make_user_with_roles(db, "rep2@x.com", ["reporter"], is_journalist=True)
    ed = make_user_with_roles(db, "ed@x.com", ["section_editor"])
    cat = Category(name="দেশ", slug="desh", materialized_path="/1/")
    db.add(cat)
    db.commit()
    return rep, rep2, ed, cat.id, token_for(rep), token_for(rep2), token_for(ed)


def _article(c, h, cat, slug):
    r = c.post(f"{E}/articles/", headers=h, json={"headline": slug, "slug": slug, "primary_category_id": cat})
    assert r.status_code == 201, r.text
    aid = r.json()["id"]
    c.patch(f"{E}/articles/{aid}", headers=h, json={"rich_content": {"type": "doc", "content": [{"type": "paragraph"}]}})
    return aid


def test_summary_and_scoped_list(raw_client, db_session):
    rep, rep2, ed, cat, h1, h2, he = _setup(db_session)
    a1 = _article(raw_client, h1, cat, "a1")
    _article(raw_client, h1, cat, "a2")
    _article(raw_client, h2, cat, "b1")
    raw_client.post(f"{E}/articles/{a1}/submit-for-review", headers=h1)

    s = raw_client.get(f"{E}/workspace/summary", headers=h1).json()
    assert s["articles"]["draft"] == 1 and s["articles"]["in_review"] == 1
    assert s["total_articles"] == 2 and s["desk"] is None

    # সাংবাদিক scope=all চাইলেও শুধু নিজের
    lst = raw_client.get(f"{E}/workspace/articles", headers=h1, params={"scope": "all"}).json()
    assert lst["total"] == 2 and len(lst["items"]) == 2

    # এডিটর সব দেখে + পেজিনেশন + ফিল্টার
    al = raw_client.get(f"{E}/workspace/articles", headers=he, params={"scope": "all", "limit": 2}).json()
    assert al["total"] == 3 and len(al["items"]) == 2
    q = raw_client.get(f"{E}/workspace/articles", headers=he, params={"scope": "all", "status_filter": "in_review"}).json()
    assert q["total"] == 1
    srch = raw_client.get(f"{E}/workspace/articles", headers=he, params={"scope": "all", "q": "b1"}).json()
    assert srch["total"] == 1
    sd = raw_client.get(f"{E}/workspace/summary", headers=he).json()
    assert sd["desk"]["queue"]["in_review"] == 1


def test_history_return_note_and_unpublish(raw_client, db_session):
    rep, _, ed, cat, h1, _, he = _setup(db_session)
    a = _article(raw_client, h1, cat, "hist")
    raw_client.post(f"{E}/articles/{a}/submit-for-review", headers=h1)

    # ফেরত পাঠাতে নোট বাধ্যতামূলক
    r = raw_client.post(f"{E}/articles/{a}/transition", headers=he, params={"new_status": "draft"})
    assert r.status_code == 400
    r = raw_client.post(f"{E}/articles/{a}/transition", headers=he, params={"new_status": "draft", "note": "সূত্র যোগ করুন"})
    assert r.status_code == 200

    for to in ("in_review",):
        raw_client.post(f"{E}/articles/{a}/submit-for-review", headers=h1)
    raw_client.post(f"{E}/articles/{a}/transition", headers=he, params={"new_status": "approved"})
    assert raw_client.post(f"{E}/articles/{a}/publish", headers=he).status_code == 200

    # আনপাবলিশ: কারণ লাগবে, সাংবাদিক পারবে না
    assert raw_client.post(f"{E}/articles/{a}/unpublish", headers=he, json={}).status_code == 400
    assert raw_client.post(f"{E}/articles/{a}/unpublish", headers=h1, json={"note": "x"}).status_code == 403
    u = raw_client.post(f"{E}/articles/{a}/unpublish", headers=he, json={"note": "তথ্যগত ভুল"})
    assert u.status_code == 200 and u.json()["status"] == "approved"

    hist = raw_client.get(f"{E}/articles/{a}/history", headers=he).json()
    tos = [h["to_status"] for h in hist]
    assert tos[0] == "approved" and "published" in tos and "draft" in tos
    assert any(h["note"] == "সূত্র যোগ করুন" and h["changed_by_name"] for h in hist)


def test_block_update_archive_restore_duplicate(raw_client, db_session):
    rep, rep2, ed, cat, h1, h2, he = _setup(db_session)
    a = _article(raw_client, h1, cat, "blk")
    b = raw_client.post(f"{E}/articles/{a}/blocks", headers=h1, json={"block_type": "paragraph", "content": {"text": "পুরনো"}}).json()
    r = raw_client.patch(f"{E}/articles/{a}/blocks/{b['id']}", headers=h1, json={"content": {"text": "নতুন"}})
    assert r.status_code == 200 and r.json()["content"]["text"] == "নতুন"
    assert raw_client.patch(f"{E}/articles/{a}/blocks/{b['id']}", headers=h2, json={"content": {"text": "x"}}).status_code == 403
    assert raw_client.patch(f"{E}/articles/{a}/blocks/9999", headers=h1, json={}).status_code == 404

    d = raw_client.post(f"{E}/articles/{a}/duplicate", headers=h1)
    assert d.status_code == 201 and d.json()["slug"] == "blk-copy" and d.json()["status"] == "draft"
    full = raw_client.get(f"{E}/articles/{d.json()['id']}", headers=h1).json()
    assert full["blocks"][0]["content"]["text"] == "নতুন"

    assert raw_client.delete(f"{E}/articles/{a}", headers=he).status_code == 204
    assert raw_client.post(f"{E}/articles/{a}/restore", headers=he).json()["status"] == "draft"
    assert raw_client.post(f"{E}/articles/{a}/restore", headers=he).status_code == 400


def test_desk_crud(raw_client, db_session):
    rep, _, ed, cat, h1, _, he = _setup(db_session)
    N = f"{E}/newsroom"
    assert raw_client.post(f"{N}/desks", headers=h1, json={"name": "x", "slug": "x"}).status_code == 403
    d = raw_client.post(f"{N}/desks", headers=he, json={"name": "জাতীয়", "slug": "nat"}).json()
    u = raw_client.patch(f"{N}/desks/{d['id']}", headers=he, json={"name": "জাতীয় ডেস্ক"})
    assert u.json()["name"] == "জাতীয় ডেস্ক"
    assert raw_client.patch(f"{N}/desks/{d['id']}", headers=he, json={"parent_desk_id": d["id"]}).status_code == 400
    assert raw_client.delete(f"{N}/desks/{d['id']}", headers=he).status_code == 204
    assert all(x["id"] != d["id"] for x in raw_client.get(f"{N}/desks", headers=he).json())
    assert any(x["id"] == d["id"] for x in raw_client.get(f"{N}/desks", headers=he, params={"include_inactive": True}).json())


def test_pitch_crud_and_visibility(raw_client, db_session):
    rep, rep2, ed, cat, h1, h2, he = _setup(db_session)
    N = f"{E}/newsroom"
    desk = raw_client.post(f"{N}/desks", headers=he, json={"name": "D", "slug": "d"}).json()["id"]
    p = raw_client.post(f"{N}/pitches", headers=h1, json={"desk_id": desk, "headline_draft": "H", "pitch_text": "T"})
    assert p.status_code == 201
    pid = p.json()["id"]
    assert raw_client.post(f"{N}/pitches", headers=h2, json={"desk_id": desk, "headline_draft": "H2", "pitch_text": "T"}).status_code == 201

    assert len(raw_client.get(f"{N}/pitches", headers=h1).json()) == 1     # নিজেরটাই
    assert len(raw_client.get(f"{N}/pitches", headers=he).json()) == 2     # এডিটর সব
    assert raw_client.get(f"{N}/pitches/{pid}", headers=h2).status_code == 403

    assert raw_client.patch(f"{N}/pitches/{pid}", headers=h1, json={"headline_draft": "নতুন"}).json()["headline_draft"] == "নতুন"
    assert raw_client.patch(f"{N}/pitches/{pid}", headers=h2, json={"headline_draft": "x"}).status_code == 403
    assert raw_client.post(f"{N}/pitches/{pid}/review", headers=h1, json={"status": "approved"}).status_code == 403
    assert raw_client.post(f"{N}/pitches/{pid}/withdraw", headers=h1).json()["status"] == "withdrawn"
    assert raw_client.patch(f"{N}/pitches/{pid}", headers=h1, json={"headline_draft": "y"}).status_code == 400
    assert raw_client.delete(f"{N}/pitches/{pid}", headers=h1).status_code == 204
    assert raw_client.get(f"{N}/pitches/{pid}", headers=he).status_code == 404


def test_assignment_board_and_lifecycle(raw_client, db_session):
    rep, rep2, ed, cat, h1, h2, he = _setup(db_session)
    N = f"{E}/newsroom"
    desk = raw_client.post(f"{N}/desks", headers=he, json={"name": "D", "slug": "d"}).json()["id"]
    past = (datetime.utcnow() - timedelta(days=1)).isoformat()
    future = (datetime.utcnow() + timedelta(days=2)).isoformat()
    mk = lambda who, dl, **kw: raw_client.post(f"{N}/assignments", headers=he, json={"desk_id": desk, "assigned_to": who, "story_brief": "ব্রিফ", "deadline": dl, **kw})
    assert raw_client.post(f"{N}/assignments", headers=h1, json={"desk_id": desk, "assigned_to": rep.id, "story_brief": "b", "deadline": future}).status_code == 403
    late = mk(rep.id, past).json()
    ok = mk(rep.id, future, priority="high").json()
    other = mk(rep2.id, future).json()

    board = raw_client.get(f"{N}/assignments", headers=he).json()
    assert board["total"] == 3
    assert raw_client.get(f"{N}/assignments", headers=he, params={"overdue": True}).json()["items"][0]["id"] == late["id"]
    assert raw_client.get(f"{N}/assignments", headers=he, params={"assigned_to": rep2.id}).json()["total"] == 1
    assert raw_client.get(f"{N}/assignments", headers=h1).status_code == 403
    assert raw_client.get(f"{E}/workspace/summary", headers=h1).json()["assignments"] == {"active": 2, "overdue": 1, "completed": 0}

    assert raw_client.get(f"{N}/assignments/{other['id']}", headers=h1).status_code == 403
    assert raw_client.patch(f"{N}/assignments/{ok['id']}", headers=he, json={"priority": "urgent"}).json()["priority"] == "urgent"
    assert raw_client.patch(f"{N}/assignments/{ok['id']}", headers=he, json={"priority": "bogus"}).status_code == 400
    r = raw_client.post(f"{N}/assignments/{ok['id']}/reassign", headers=he, json={"assigned_to": rep2.id, "note": "ছুটিতে"})
    assert r.json()["assigned_to"] == rep2.id
    assert raw_client.post(f"{N}/assignments/{ok['id']}/complete", headers=h1).status_code == 403

    # অ্যাসাইনমেন্ট থেকে খসড়া
    dr = raw_client.post(f"{N}/assignments/{other['id']}/create-draft", headers=h2, json={"primary_category_id": cat})
    assert dr.status_code == 201
    art = dr.json()
    assert raw_client.get(f"{N}/assignments/{other['id']}", headers=h2).json()["article_id"] == art["id"]
    assert raw_client.post(f"{N}/assignments/{other['id']}/create-draft", headers=h2, json={"primary_category_id": cat}).status_code == 400
    assert raw_client.get(f"{E}/articles/{art['id']}/history", headers=he).json()[0]["to_status"] == "draft"

    assert raw_client.post(f"{N}/assignments/{other['id']}/complete", headers=h2).json()["status"] == "completed"
    assert raw_client.patch(f"{N}/assignments/{other['id']}", headers=he, json={"priority": "low"}).status_code == 400
    assert raw_client.post(f"{N}/assignments/{late['id']}/cancel", headers=he).json()["status"] == "cancelled"
    assert raw_client.delete(f"{N}/desks/{desk}", headers=he).status_code == 400   # সক্রিয় কাজ আছে (ok)
