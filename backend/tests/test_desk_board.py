"""ডেস্ক ম্যানেজমেন্ট: holder (বল কার কোর্টে), বিলম্ব, ওভারভিউ/পাইপলাইন, সদস্য, হস্তান্তর, ক্যাটাগরি-ম্যাপ।"""
from datetime import timedelta

from app.models.article import Article, ArticleStatusHistory
from app.models.newsroom import EditorialDesk
from app.models.taxonomy import Category
from app.services import desks as svc
from tests.conftest import make_user_with_roles, token_for

E = "/api/v1/editorial/articles"
N = "/api/v1/editorial/newsroom"


def _setup(db):
    cat = Category(name="রাজনীতি", slug="politics"); db.add(cat)
    desk = EditorialDesk(name="জাতীয়", slug="national"); db.add(desk); db.commit()
    admin = make_user_with_roles(db, "boss@x.com", ["super_admin"])
    rep = make_user_with_roles(db, "rep@x.com", ["reporter"])
    ed = make_user_with_roles(db, "ed@x.com", ["section_editor"])
    return cat, desk, admin, rep, ed


def _mk(raw, h, cat, slug, **extra):
    r = raw.post(E + "/", headers=h, json={"headline": "শিরোনাম " + slug, "slug": slug, "primary_category_id": cat.id, **extra})
    assert r.status_code == 201, r.text
    return r.json()


def test_category_map_assigns_desk_and_author_holds(raw_client, db_session):
    cat, desk, admin, rep, ed = _setup(db_session)
    ha, hr = token_for(admin), token_for(rep)
    assert raw_client.put(f"{N}/desks/{desk.id}/categories", headers=ha, json={"category_ids": [cat.id]}).status_code == 200
    a = _mk(raw_client, hr, cat, "s1")
    assert a["desk_id"] == desk.id
    got = raw_client.get(f"{E}/{a['id']}", headers=hr).json()
    assert got["holder_role"] == "author" and got["holder_id"] == rep.id and got["desk_name"] == "জাতীয়"
    assert [t["state"] for t in got["trail"]] == ["current", "todo", "todo"]


def test_holder_follows_workflow_and_return_note(raw_client, db_session):
    cat, desk, admin, rep, ed = _setup(db_session)
    ha, hr, he = token_for(admin), token_for(rep), token_for(ed)
    a = _mk(raw_client, hr, cat, "s2", desk_id=desk.id)
    raw_client.patch(f"{E}/{a['id']}", headers=ha, json={"assigned_editor_id": ed.id})
    # রিভিউতে → সম্পাদকের কাছে
    art = db_session.get(Article, a["id"]); art.rich_content = {"type": "doc", "content": [{"type": "paragraph", "content": [{"type": "text", "text": "লেখা " * 40}]}]}; db_session.commit()
    r = raw_client.post(f"{E}/{a['id']}/submit-for-review", headers=hr); assert r.status_code == 200, r.text
    g = raw_client.get(f"{E}/{a['id']}", headers=ha).json()
    assert g["status"] == "in_review" and g["holder_role"] == "editor" and g["holder_id"] == ed.id and g["holder_name"]
    # ফেরত → লেখকের কাছে, নোটসহ
    r = raw_client.post(f"{E}/{a['id']}/transition", headers=ha, params={"new_status": "draft", "note": "তথ্যসূত্র দিন"}); assert r.status_code == 200, r.text
    g = raw_client.get(f"{E}/{a['id']}", headers=ha).json()
    assert g["holder_role"] == "author" and g["returned_note"] == "তথ্যসূত্র দিন"


def test_overdue_uses_desk_sla(raw_client, db_session):
    cat, desk, admin, rep, ed = _setup(db_session)
    ha = token_for(admin)
    a = _mk(raw_client, ha, cat, "s3", desk_id=desk.id)
    art = db_session.get(Article, a["id"])
    art.status, art.holder_role, art.holder_since = "in_review", "editor", svc.utcnow() - timedelta(hours=5)
    db_session.commit()
    assert raw_client.get(f"{E}/{a['id']}", headers=ha).json()["overdue"] is True
    raw_client.put(f"{N}/desks/{desk.id}/sla", headers=ha, json={"review_sla_hours": 8})
    assert raw_client.get(f"{E}/{a['id']}", headers=ha).json()["overdue"] is False
    assert raw_client.put(f"{N}/desks/{desk.id}/sla", headers=ha, json={"review_sla_hours": 0}).status_code == 400


def test_overview_pipeline_and_filters(raw_client, db_session):
    cat, desk, admin, rep, ed = _setup(db_session)
    ha = token_for(admin)
    a1 = _mk(raw_client, ha, cat, "p1", desk_id=desk.id)
    a2 = _mk(raw_client, ha, cat, "p2", desk_id=desk.id)
    art = db_session.get(Article, a2["id"]); art.status, art.holder_role, art.holder_id, art.holder_since = "approved", "publisher", None, svc.utcnow() - timedelta(hours=3); db_session.commit()
    ov = raw_client.get(f"{N}/desks/overview", headers=ha).json()
    d = next(x for x in ov if x["id"] == desk.id)
    assert d["counts"]["draft"] == 1 and d["counts"]["approved"] == 1 and d["overdue"] == 1 and d["oldest_waiting_hours"] >= 3
    p = raw_client.get(f"{N}/desks/{desk.id}/pipeline", headers=ha).json()
    assert p["totals"]["draft"] == 1 and p["columns"]["approved"][0]["id"] == a2["id"] and p["columns"]["approved"][0]["overdue"] is True
    assert raw_client.get(f"{N}/desks/{desk.id}/pipeline", headers=ha, params={"overdue_only": True}).json()["totals"]["draft"] == 0
    stuck = raw_client.get(E + "/", headers=ha, params={"stuck_hours": 2}).json()
    assert [x["id"] for x in stuck] == [a2["id"]]
    assert [x["id"] for x in raw_client.get(E + "/", headers=ha, params={"desk_id": desk.id, "holder_id": admin.id}).json()] == [a1["id"]]


def test_members_permissions_and_visibility(raw_client, db_session):
    cat, desk, admin, rep, ed = _setup(db_session)
    ha, hr, he = token_for(admin), token_for(rep), token_for(ed)
    r = raw_client.post(f"{N}/desks/{desk.id}/members", headers=ha, json={"user_id": ed.id, "role": "head"}); assert r.status_code == 201, r.text
    assert raw_client.post(f"{N}/desks/{desk.id}/members", headers=ha, json={"user_id": ed.id, "role": "head"}).status_code == 400
    assert raw_client.post(f"{N}/desks/{desk.id}/members", headers=ha, json={"user_id": rep.id, "role": "boss"}).status_code == 400
    # সদস্য নয় এমন রিপোর্টার ডেস্ক দেখতে পারে না; যোগ করা যায় না
    assert raw_client.get(f"{N}/desks/{desk.id}/pipeline", headers=hr).status_code == 403
    assert raw_client.post(f"{N}/desks/{desk.id}/members", headers=hr, json={"user_id": rep.id}).status_code == 403
    # head (সম্পাদক) সদস্য যোগ করতে পারে; সদস্য হলে রিপোর্টার দেখতে পারে
    mid = raw_client.post(f"{N}/desks/{desk.id}/members", headers=he, json={"user_id": rep.id, "role": "reporter"}).json()["id"]
    assert raw_client.get(f"{N}/desks/{desk.id}/pipeline", headers=hr).status_code == 200
    det = raw_client.get(f"{N}/desks/{desk.id}/detail", headers=he).json()
    assert det["can_manage"] is True and {m["name"] for m in det["members"]}
    db_session.refresh(desk); assert desk.desk_head_id == ed.id  # পুরনো ফিল্ড সঙ্গতিপূর্ণ
    assert raw_client.delete(f"{N}/desks/{desk.id}/members/{mid}", headers=he).status_code == 204
    assert raw_client.get(f"{N}/desks/overview", headers=hr).json() == []


def test_handoff_updates_holder_history_and_notifies(raw_client, db_session):
    from app.models.marketing import Notification
    cat, desk, admin, rep, ed = _setup(db_session)
    ha = token_for(admin)
    a = _mk(raw_client, ha, cat, "h1", desk_id=desk.id)
    art = db_session.get(Article, a["id"]); art.status, art.holder_role, art.holder_id = "in_review", "editor", None; db_session.commit()
    r = raw_client.post(f"{E}/{a['id']}/handoff", headers=ha, json={"to_user_id": ed.id, "note": "আপনি দেখুন"}); assert r.status_code == 200, r.text
    assert r.json()["holder_id"] == ed.id and r.json()["holder_name"]
    h = db_session.query(ArticleStatusHistory).filter_by(article_id=a["id"]).order_by(ArticleStatusHistory.id.desc()).first()
    assert "হস্তান্তর" in h.note and "আপনি দেখুন" in h.note
    assert db_session.query(Notification).filter_by(user_id=ed.id, type="ArticleHandoff").count() == 1
    assert raw_client.post(f"{E}/{a['id']}/handoff", headers=ha, json={"to_user_id": rep.id}).status_code == 400  # রিভিউ-অনুমতি নেই


def test_category_stealing_and_activity(raw_client, db_session):
    cat, desk, admin, rep, ed = _setup(db_session)
    ha = token_for(admin)
    d2 = EditorialDesk(name="খেলা", slug="sports"); db_session.add(d2); db_session.commit()
    raw_client.put(f"{N}/desks/{desk.id}/categories", headers=ha, json={"category_ids": [cat.id]})
    raw_client.put(f"{N}/desks/{d2.id}/categories", headers=ha, json={"category_ids": [cat.id]})
    assert raw_client.get(f"{N}/desks/{desk.id}/detail", headers=ha).json()["categories"] == []
    assert svc.desk_for_category(db_session, cat.id) == d2.id
    a = _mk(raw_client, ha, cat, "ac1")
    raw_client.patch(f"{E}/{a['id']}", headers=ha, json={"desk_id": d2.id})
    db_session.add(ArticleStatusHistory(article_id=a["id"], from_status="draft", to_status="in_review", changed_by=admin.id, note="x")); db_session.commit()
    act = raw_client.get(f"{N}/desks/{d2.id}/activity", headers=ha).json()
    assert act and act[0]["to_status"] == "in_review" and act[0]["by"]


def test_staff_list(raw_client, db_session):
    cat, desk, admin, rep, ed = _setup(db_session)
    r = raw_client.get(f"{N}/staff", headers=token_for(rep)).json()
    assert {u["email"] for u in r} >= {"rep@x.com", "ed@x.com"}
    assert all(u["email"] != "nobody" for u in r)
    assert [u for u in raw_client.get(f"{N}/staff", headers=token_for(rep), params={"q": "ed@"}).json()] and True
