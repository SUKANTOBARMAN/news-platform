"""
অথরাইজেশন ম্যাট্রিক্স — স্থায়ী গার্ড।
১) লগইন ছাড়া কোনো admin/editorial route খোলা থাকলে ফেল করবে (নতুন route যোগ করলেও ধরা পড়বে)।
২) রিডার/রিপোর্টার/মডারেটরের সীমা ঠিক আছে কি না।
৩) সাধারণ রিডার paywall বাইপাস করতে পারে না।
"""
import pytest
from fastapi.routing import APIRoute

from app.main import app
from tests.conftest import make_user_with_roles, token_for

PROTECTED = ("/api/v1/admin/", "/api/v1/editorial/")


def _protected_routes():
    out = []
    for r in app.routes:
        if isinstance(r, APIRoute) and r.path.startswith(PROTECTED):
            for m in r.methods - {"HEAD", "OPTIONS"}:
                out.append((m, r.path))
    return out


@pytest.mark.parametrize("method,path", _protected_routes())
def test_no_token_is_rejected(raw_client, method, path):
    url = path.replace("{", "").replace("}", "")  # path-param নাম থেকে সাধারণ মান
    import re
    url = re.sub(r"\{[^}]+\}", "1", path)
    resp = raw_client.request(method, url)
    assert resp.status_code == 401, f"{method} {path} লগইন ছাড়াই খোলা ({resp.status_code})"


def test_plain_reader_gets_403_on_staff_areas(raw_client, db_session):
    reader = make_user_with_roles(db_session, "reader@example.com", [])
    h = token_for(reader)
    assert raw_client.get("/api/v1/editorial/articles/", headers=h).status_code == 403
    assert raw_client.get("/api/v1/admin/users/", headers=h).status_code == 403


def test_reporter_limits(raw_client, db_session):
    rep = make_user_with_roles(db_session, "rep@example.com", ["reporter"], is_journalist=True)
    other = make_user_with_roles(db_session, "rep2@example.com", ["reporter"], is_journalist=True)
    admin = make_user_with_roles(db_session, "adm@example.com", ["super_admin"])
    cat = raw_client.post("/api/v1/admin/taxonomy/categories", headers=token_for(admin),
                          json={"name": "ক", "slug": "k"}).json()["id"]
    r = raw_client.post("/api/v1/editorial/articles/", headers=token_for(rep),
                        json={"headline": "x", "slug": "rep-a", "primary_category_id": cat})
    assert r.status_code == 201
    aid = r.json()["id"]
    base = f"/api/v1/editorial/articles/{aid}"
    assert raw_client.patch(base, headers=token_for(rep), json={"headline": "y"}).status_code == 200
    assert raw_client.patch(base, headers=token_for(other), json={"headline": "z"}).status_code == 403
    assert raw_client.post(f"{base}/publish", headers=token_for(rep)).status_code == 403
    assert raw_client.post(f"{base}/schedule", headers=token_for(rep),
                           json={"scheduled_at": "2030-01-01T00:00:00Z"}).status_code == 403
    assert raw_client.post(f"{base}/transition", headers=token_for(rep),
                           params={"new_status": "approved"}).status_code == 403
    assert raw_client.delete(base, headers=token_for(rep)).status_code == 403
    # ফাঁকা লেখা রিভিউতে যায় না; কনটেন্ট দিলে যায়
    assert raw_client.post(f"{base}/submit-for-review", headers=token_for(rep)).status_code == 422
    raw_client.patch(base, headers=token_for(rep), json={"rich_content": {"type": "doc", "content": [{"type": "paragraph"}]}})
    assert raw_client.post(f"{base}/submit-for-review", headers=token_for(rep)).status_code == 200


def test_role_escalation_blocked(raw_client, db_session):
    support = make_user_with_roles(db_session, "sup@example.com", ["support"])
    victim = make_user_with_roles(db_session, "v@example.com", [])
    from app.models.user import Role
    sa = db_session.query(Role).filter(Role.name == "super_admin").one()
    resp = raw_client.post(f"/api/v1/admin/users/{victim.id}/roles", headers=token_for(support),
                           json={"role_id": sa.id})
    assert resp.status_code == 403


def test_moderator_cannot_touch_billing(raw_client, db_session):
    mod = make_user_with_roles(db_session, "mod@example.com", ["moderator"])
    assert raw_client.get("/api/v1/admin/billing/plans", headers=token_for(mod)).status_code == 403


def test_event_tier_requires_organizer(raw_client, db_session):
    a = make_user_with_roles(db_session, "ea@example.com", [])
    b = make_user_with_roles(db_session, "eb@example.com", [])
    ev = raw_client.post("/api/v1/user/events/", headers=token_for(a), json={
        "title": "E", "slug": "e-1", "start_time": "2030-10-01T09:00:00", "end_time": "2030-10-01T17:00:00"})
    eid = ev.json()["id"]
    body = {"tier_name": "G", "price": 1, "quantity_available": 1}
    assert raw_client.post(f"/api/v1/user/events/{eid}/tiers", json=body).status_code == 401
    assert raw_client.post(f"/api/v1/user/events/{eid}/tiers", headers=token_for(b), json=body).status_code == 403
    assert raw_client.post(f"/api/v1/user/events/{eid}/tiers", headers=token_for(a), json=body).status_code == 201


def test_reader_does_not_bypass_paywall(raw_client, db_session):
    from app.models.article import Article, Category
    from app.services.paywall import evaluate_access
    reader = make_user_with_roles(db_session, "pwr@example.com", [])
    staff = make_user_with_roles(db_session, "pws@example.com", ["copy_editor"])
    cat = Category(name="c", slug="c-pw")
    db_session.add(cat); db_session.flush()
    art = Article(created_by=staff.id, headline="h", slug="pw-x", primary_category_id=cat.id, status="published", is_premium=True)
    db_session.add(art); db_session.commit()
    assert evaluate_access(db_session, art, reader).locked is True
    assert evaluate_access(db_session, art, staff).locked is False
