"""ধাপ ৩: সব রিসোর্সের Update/Delete/স্টেট-অ্যাকশন (CRUD সম্পূর্ণকরণ)।"""
from datetime import date, datetime, timedelta

import pytest

from app.models.article import Article
from app.models.taxonomy import Category
from tests.conftest import make_user_with_roles, token_for

A = "/api/v1/admin"
E = "/api/v1/editorial"
U = "/api/v1/user"


@pytest.fixture()
def cat(db_session):
    c = Category(name="দেশ", slug="desh", materialized_path="/1/")
    db_session.add(c)
    db_session.commit()
    return c.id


# ───────── Billing ─────────


def test_plan_update_reactivate_delete(client):
    r = client.post(f"{A}/billing/plans", json={"name": "মাসিক", "slug": "monthly", "price": 100})
    pid = r.json()["id"]
    r = client.patch(f"{A}/billing/plans/{pid}", json={"price": 150, "features": ["ad_free"]})
    assert r.status_code == 200 and r.json()["price"] == 150 and r.json()["name"] == "মাসিক"
    client.post(f"{A}/billing/plans", json={"name": "বার্ষিক", "slug": "yearly", "price": 900})
    assert client.patch(f"{A}/billing/plans/{pid}", json={"slug": "yearly"}).status_code == 400
    client.patch(f"{A}/billing/plans/{pid}/deactivate")
    assert client.patch(f"{A}/billing/plans/{pid}/reactivate").json()["is_active"] is True
    assert client.delete(f"{A}/billing/plans/{pid}").status_code == 204
    assert client.get(f"{A}/billing/plans/{pid}").status_code == 404


def test_plan_delete_blocked_when_institution_uses_it(client):
    pid = client.post(f"{A}/billing/plans", json={"name": "B2B", "slug": "b2b", "price": 1}).json()["id"]
    r = client.post(f"{A}/billing/institutions", json={"organization_name": "ঢাবি", "plan_id": pid, "seats_allowed": 10})
    assert r.status_code == 201, r.text
    iid = r.json()["id"]
    assert client.delete(f"{A}/billing/plans/{pid}").status_code == 409
    r = client.patch(f"{A}/billing/institutions/{iid}", json={"seats_allowed": 50})
    assert r.status_code == 200 and r.json()["seats_allowed"] == 50
    d = client.post(f"{A}/billing/institutions/{iid}/domains", json={"domain_name": "du.ac.bd"}).json()
    did = d["domains"][0]["id"]
    assert client.delete(f"{A}/billing/institutions/{iid}/domains/{did}").status_code == 204


def test_paywall_rule_update_delete(client):
    rid = client.post(f"{A}/billing/paywall-rules", json={"title": "r1", "priority": 1}).json()["id"]
    r = client.patch(f"{A}/billing/paywall-rules/{rid}", json={"priority": 9, "free_articles_override": 3})
    assert r.json()["priority"] == 9 and r.json()["title"] == "r1"
    assert client.delete(f"{A}/billing/paywall-rules/{rid}").status_code == 204
    assert client.delete(f"{A}/billing/paywall-rules/{rid}").status_code == 404


# ───────── Ads ─────────


def test_ads_zone_campaign_category_crud(client):
    zid = client.post(f"{A}/ads/zones", json={"zone_name": "হেডার", "slug": "hdr"}).json()["id"]
    assert client.patch(f"{A}/ads/zones/{zid}", json={"width": 728}).json()["width"] == 728
    body = {"title": "c", "client_name": "x", "ad_zone_id": zid, "target_url": "http://a.b",
            "start_date": "2026-01-01", "end_date": "2026-02-01", "total_budget": 100}
    cid = client.post(f"{A}/ads/campaigns", json=body).json()["id"]
    assert client.delete(f"{A}/ads/zones/{zid}").status_code == 409
    assert client.post(f"{A}/ads/campaigns/{cid}/pause").json()["is_active"] is False
    assert client.post(f"{A}/ads/campaigns/{cid}/resume").json()["is_active"] is True
    assert client.patch(f"{A}/ads/campaigns/{cid}", json={"end_date": "2025-01-01"}).status_code == 400
    client.post(f"{A}/ads/campaigns/{cid}/spend", params={"amount": 10})
    assert client.patch(f"{A}/ads/campaigns/{cid}", json={"total_budget": 5}).status_code == 400
    assert client.delete(f"{A}/ads/campaigns/{cid}").status_code == 409  # খরচ হয়েছে
    client.patch(f"{A}/ads/campaigns/{cid}", json={"total_budget": 500})
    ccid = client.post(f"{A}/ads/classified-categories", json={"name": "গাড়ি", "slug": "cars"}).json()["id"]
    assert client.patch(f"{A}/ads/classified-categories/{ccid}", json={"name": "যানবাহন"}).json()["name"] == "যানবাহন"
    assert client.patch(f"{A}/ads/classified-categories/{ccid}", json={"parent_id": ccid}).status_code == 400
    assert client.delete(f"{A}/ads/classified-categories/{ccid}").status_code == 204


# ───────── Circulation ─────────


def test_contract_and_invoice_lifecycle(client, db_session):
    u = make_user_with_roles(db_session, "fl@x.com", ["reporter"])
    cid = client.post(f"{A}/circulation/contracts", json={"user_id": u.id, "payment_type": "per_article", "rate_amount": 500}).json()["id"]
    assert client.patch(f"{A}/circulation/contracts/{cid}", json={"rate_amount": 600}).json()["rate_amount"] == 600
    assert client.post(f"{A}/circulation/contracts/{cid}/terminate").json()["is_active"] is False
    inv = client.post(f"{A}/circulation/invoices", json={
        "user_id": u.id, "period_start": "2026-01-01", "period_end": "2026-01-31",
        "items": [{"description": "a", "quantity": 2, "rate": 100}]}).json()
    r = client.patch(f"{A}/circulation/invoices/{inv['id']}", json={"items": [{"description": "b", "quantity": 3, "rate": 50}]})
    assert r.status_code == 200 and r.json()["total_amount"] == 150 and len(r.json()["items"]) == 1
    client.post(f"{A}/circulation/invoices/{inv['id']}/mark-paid")
    assert client.patch(f"{A}/circulation/invoices/{inv['id']}", json={"period_end": "2026-02-01"}).status_code == 409
    assert client.post(f"{A}/circulation/invoices/{inv['id']}/void").status_code == 409
    assert client.delete(f"{A}/circulation/invoices/{inv['id']}").status_code == 409
    inv2 = client.post(f"{A}/circulation/invoices", json={"user_id": u.id, "period_start": "2026-02-01", "period_end": "2026-02-28", "items": []}).json()
    assert client.post(f"{A}/circulation/invoices/{inv2['id']}/void").json()["status"] == "void"
    assert client.delete(f"{A}/circulation/invoices/{inv2['id']}").status_code == 204
    assert client.delete(f"{A}/circulation/contracts/{cid}").status_code == 204


# ───────── Marketing / Engagement / Flags ─────────


def test_poll_update_close_delete(client):
    p = client.post(f"{A}/marketing/polls", json={"question": "q?", "options": [{"option_text": "a"}, {"option_text": "b"}]}).json()
    r = client.patch(f"{A}/marketing/polls/{p['id']}", json={"question": "নতুন?", "options": [{"option_text": "x"}, {"option_text": "y"}, {"option_text": "z"}]})
    assert r.status_code == 200 and len(r.json()["options"]) == 3 and r.json()["question"] == "নতুন?"
    assert client.post(f"{A}/marketing/polls/{p['id']}/close").json()["is_active"] is False
    assert client.get(f"{A}/marketing/polls").status_code == 200
    assert client.delete(f"{A}/marketing/polls/{p['id']}").status_code == 204
    assert client.get(f"{A}/marketing/polls/{p['id']}").status_code == 404


def test_puzzle_update_publish_delete_and_comment_moderation(client, db_session, cat):
    body = {"title": "কুইজ", "slug": "q1", "questions": [{"question": "1+1", "options": ["1", "2"], "correct_index": 1}]}
    pid = client.post(f"{A}/engagement/puzzles", json=body).json()["id"]
    r = client.patch(f"{A}/engagement/puzzles/{pid}", json={"questions": [{"question": "2+2", "options": ["4", "5"], "correct_index": 0}]})
    assert r.status_code == 200
    assert client.get(f"{A}/engagement/puzzles/{pid}").json()["questions"][0]["question"] == "2+2"
    bad = client.patch(f"{A}/engagement/puzzles/{pid}", json={"questions": [{"question": "q", "options": ["a"], "correct_index": 3}]})
    assert bad.status_code == 400
    assert client.post(f"{A}/engagement/puzzles/{pid}/unpublish").json()["is_active"] is False
    assert client.delete(f"{A}/engagement/puzzles/{pid}").status_code == 204

    u = make_user_with_roles(db_session, "r@x.com", ["reporter"])
    art = Article(headline="h", slug="h", primary_category_id=cat, created_by=u.id, status="published")
    db_session.add(art)
    db_session.commit()
    rc = _raw = None
    from app.models.engagement import Comment
    cm = Comment(article_id=art.id, user_id=u.id, body="spam", materialized_path="/1/")
    db_session.add(cm)
    db_session.commit()
    assert any(c["id"] == cm.id for c in client.get(f"{A}/engagement/comments").json())
    assert client.post(f"{A}/engagement/comments/{cm.id}/moderate", params={"new_status": "hidden"}).json()["status"] == "hidden"
    assert client.post(f"{A}/engagement/comments/{cm.id}/moderate", params={"new_status": "zzz"}).status_code == 400
    assert client.delete(f"{A}/engagement/comments/{cm.id}").status_code == 204
    assert not client.get(f"{A}/engagement/comments").json()


def test_flag_delete_and_notifications(client, db_session):
    fid = client.post(f"{A}/experiments/flags", json={"name": "f1"}).json()["id"]
    assert client.delete(f"{A}/experiments/flags/{fid}").status_code == 204
    u = make_user_with_roles(db_session, "n@x.com", ["reporter"])
    n = client.post(f"{A}/marketing/notifications", json={"user_id": u.id, "type": "x", "title": "t"}).json()
    assert len(client.get(f"{A}/marketing/notifications", params={"user_id": u.id}).json()) == 1
    assert client.delete(f"{A}/marketing/notifications/{n['id']}").status_code == 204


# ───────── Settings / Taxonomy ─────────


def test_pages_menus_settings(client):
    pid = client.post(f"{A}/settings/pages", json={"title": "আমাদের কথা", "slug": "about", "content": {"blocks": []}}).json()["id"]
    assert client.get(f"{A}/settings/pages/{pid}").status_code == 200
    assert client.delete(f"{A}/settings/pages/{pid}").status_code == 204
    m = client.post(f"{A}/settings/menus", json={"name": "হেডার", "slug": "header"}).json()
    i1 = client.post(f"{A}/settings/menus/{m['id']}/items", json={"label": "a", "url": "/a"}).json()
    i2 = client.post(f"{A}/settings/menus/{m['id']}/items", json={"label": "b", "url": "/b", "parent_id": i1["id"]}).json()
    r = client.post(f"{A}/settings/menus/{m['id']}/reorder", json={"item_ids": [i2["id"], i1["id"]]})
    assert [x["id"] for x in sorted(r.json()["items"], key=lambda x: x["sort_order"])] == [i2["id"], i1["id"]]
    assert client.patch(f"{A}/settings/menus/{m['id']}/items/{i1['id']}", json={"label": "A"}).json()["label"] == "A"
    assert client.patch(f"{A}/settings/menus/{m['id']}/items/{i1['id']}", json={"parent_id": i1["id"]}).status_code == 400
    assert client.delete(f"{A}/settings/menus/{m['id']}/items/{i1['id']}").status_code == 204
    assert client.patch(f"{A}/settings/menus/{m['id']}", json={"is_active": False}).json()["is_active"] is False
    assert client.delete(f"{A}/settings/menus/{m['id']}").status_code == 204
    client.put(f"{A}/settings/settings", json={"key": "k", "value": "v"})
    assert client.delete(f"{A}/settings/settings/k").status_code == 204


def test_tag_merge_topic_delete_reorder(client, db_session, cat):
    t1 = client.post(f"{A}/taxonomy/tags", json={"name": "a", "slug": "a"}).json()["id"]
    t2 = client.post(f"{A}/taxonomy/tags", json={"name": "b", "slug": "b"}).json()["id"]
    assert client.patch(f"{A}/taxonomy/tags/{t1}", json={"name": "এ"}).json()["name"] == "এ"
    assert client.patch(f"{A}/taxonomy/tags/{t1}", json={"slug": "b"}).status_code == 400
    u = make_user_with_roles(db_session, "t@x.com", ["reporter"])
    art = Article(headline="h", slug="h", primary_category_id=cat, created_by=u.id)
    from app.models.taxonomy import Tag
    art.tags = [db_session.get(Tag, t1)]
    db_session.add(art)
    db_session.commit()
    r = client.post(f"{A}/taxonomy/tags/{t1}/merge/{t2}")
    assert r.status_code == 200 and r.json()["article_count"] == 1
    assert client.get(f"{A}/taxonomy/tags").status_code == 200
    tp = client.post(f"{A}/taxonomy/topics", json={"name": "t", "slug": "t"}).json()["id"]
    assert client.delete(f"{A}/taxonomy/topics/{tp}").status_code == 204
    assert client.post(f"{A}/taxonomy/categories/reorder", json={"category_ids": [cat]}).status_code == 200
    assert client.post(f"{A}/taxonomy/categories/reorder", json={"category_ids": [9999]}).status_code == 404


# ───────── Users / Roles (আসল পারমিশনসহ) ─────────


def test_user_admin_actions(raw_client, db_session):
    admin = make_user_with_roles(db_session, "adm@x.com", ["super_admin"])
    other = make_user_with_roles(db_session, "o@x.com", ["reporter"])
    h = token_for(admin)
    r = raw_client.patch(f"{A}/users/{other.id}", headers=h, json={"first_name": "নতুন", "phone": "01711111111"})
    assert r.status_code == 200 and r.json()["first_name"] == "নতুন"
    assert raw_client.post(f"{A}/users/{other.id}/suspend", headers=h, json={"reason": "spam"}).json()["is_active"] is False
    assert raw_client.get(f"{U}/profile/me", headers=token_for(other)).status_code == 401
    assert raw_client.post(f"{A}/users/{other.id}/activate", headers=h).json()["is_active"] is True
    assert raw_client.get(f"{U}/profile/me", headers=token_for(other)).status_code == 200
    assert raw_client.post(f"{A}/users/{admin.id}/suspend", headers=h).status_code == 400
    assert raw_client.delete(f"{A}/users/{other.id}", headers=h).status_code == 204
    assert raw_client.get(f"{A}/users/{other.id}", headers=h).json()["is_active"] is False


def test_user_admin_cannot_touch_super_admin_and_needs_permission(raw_client, db_session):
    sup = make_user_with_roles(db_session, "s@x.com", ["super_admin"])
    mgr = make_user_with_roles(db_session, "m@x.com", ["reporter"])
    assert raw_client.post(f"{A}/users/{sup.id}/suspend", headers=token_for(mgr)).status_code == 403
    assert raw_client.patch(f"{A}/users/{sup.id}", headers=token_for(mgr), json={"first_name": "x"}).status_code == 403


def test_role_rename_delete(raw_client, db_session):
    sup = make_user_with_roles(db_session, "s@x.com", ["super_admin"])
    h = token_for(sup)
    rid = raw_client.post(f"{A}/users/roles/", headers=h, json={"name": "intern"}).json()["id"]
    assert raw_client.patch(f"{A}/users/roles/{rid}", headers=h, json={"name": "trainee"}).json()["name"] == "trainee"
    u = make_user_with_roles(db_session, "u@x.com", ["trainee"]) if False else None
    assert raw_client.delete(f"{A}/users/roles/{rid}", headers=h).status_code == 204
    sa = next(r for r in raw_client.get(f"{A}/users/roles/", headers=h).json() if r["name"] == "super_admin")
    assert raw_client.delete(f"{A}/users/roles/{sa['id']}", headers=h).status_code == 403
    assert raw_client.patch(f"{A}/users/roles/{sa['id']}", headers=h, json={"name": "boss"}).status_code == 403


def test_webhook_update_rotate(client):
    w = client.post(f"{A}/compliance/webhooks", json={"name": "w", "target_url": "http://x.y", "event_type": "article.published"}).json()
    r = client.patch(f"{A}/compliance/webhooks/{w['id']}", json={"name": "w2"})
    assert r.json()["name"] == "w2" and r.json()["secret_key"] == w["secret_key"]
    assert client.post(f"{A}/compliance/webhooks/{w['id']}/rotate-secret").json()["secret_key"] != w["secret_key"]


# ───────── ইউজার-পাশ ─────────


def test_profile_edit_password_devices(raw_client, db_session):
    u = make_user_with_roles(db_session, "p@x.com", ["reporter"])
    other = make_user_with_roles(db_session, "p2@x.com", ["reporter"])
    h = token_for(u)
    other.phone = "01800000000"
    db_session.commit()
    r = raw_client.patch(f"{U}/profile/me", headers=h, json={"last_name": "নতুন", "preferred_locale": "en"})
    assert r.status_code == 200 and r.json()["last_name"] == "নতুন" and r.json()["email"] == "p@x.com"
    assert raw_client.patch(f"{U}/profile/me", headers=h, json={"phone": "01800000000"}).status_code == 400
    assert raw_client.post(f"{U}/profile/me/change-password", headers=h, json={"current_password": "bad", "new_password": "newpass1234"}).status_code == 400
    cp = raw_client.post(f"{U}/profile/me/change-password", headers=h, json={"current_password": "testpass123", "new_password": "newpass1234"})
    assert cp.status_code == 200
    assert raw_client.get(f"{U}/profile/me", headers=h).status_code == 401  # পুরোনো টোকেন বাতিল
    h = {"Authorization": f"Bearer {cp.json()['access_token']}"}
    login = raw_client.post("/api/v1/auth/login", json={"email": "p@x.com", "password": "newpass1234"})
    assert login.status_code == 200, login.text
    d = raw_client.post(f"{U}/profile/devices", headers=h, json={"device_fingerprint": "f" * 16, "platform": "web"}).json()
    assert raw_client.patch(f"{U}/profile/devices/{d['id']}", headers=h, json={"is_notifications_enabled": False}).json()["is_notifications_enabled"] is False
    assert raw_client.delete(f"{U}/profile/devices/{d['id']}", headers=token_for(other)).status_code == 404
    assert raw_client.delete(f"{U}/profile/devices/{d['id']}", headers=h).status_code == 204


def test_classified_own_crud(raw_client, db_session, client):
    ccid = client.post(f"{A}/ads/classified-categories", json={"name": "গাড়ি", "slug": "cars"}).json()["id"]
    u = make_user_with_roles(db_session, "c@x.com", ["reporter"])
    o = make_user_with_roles(db_session, "c2@x.com", ["reporter"])
    h, ho = token_for(u), token_for(o)
    ad = raw_client.post(f"{U}/classifieds/", headers=h, json={"category_id": ccid, "title": "t", "description": "d", "contact_info": {"p": "1"}}).json()
    r = raw_client.patch(f"{U}/classifieds/{ad['id']}", headers=h, json={"price": 99, "title": "নতুন"})
    assert r.status_code == 200 and r.json()["price"] == 99
    assert raw_client.patch(f"{U}/classifieds/{ad['id']}", headers=ho, json={"price": 1}).status_code == 403
    assert raw_client.post(f"{U}/classifieds/{ad['id']}/mark-sold", headers=h).json()["status"] == "sold"
    assert raw_client.post(f"{U}/classifieds/{ad['id']}/renew", headers=h).json()["status"] == "active"
    assert raw_client.get(f"{U}/classifieds/my/{ad['id']}", headers=h).status_code == 200
    assert raw_client.delete(f"{U}/classifieds/{ad['id']}", headers=ho).status_code == 403
    assert raw_client.delete(f"{U}/classifieds/{ad['id']}", headers=h).status_code == 204


def test_event_manage_and_comment_edit(raw_client, db_session, cat):
    u = make_user_with_roles(db_session, "e@x.com", ["reporter"])
    o = make_user_with_roles(db_session, "e2@x.com", ["reporter"])
    h, ho = token_for(u), token_for(o)
    now = datetime.utcnow()
    ev = raw_client.post(f"{U}/events/", headers=h, json={"title": "e", "slug": "e1", "start_time": now.isoformat(), "end_time": (now + timedelta(hours=2)).isoformat()}).json()
    assert len(raw_client.get(f"{U}/events/my", headers=h).json()) == 1
    assert raw_client.patch(f"{U}/events/{ev['id']}", headers=ho, json={"title": "x"}).status_code == 403
    assert raw_client.patch(f"{U}/events/{ev['id']}", headers=h, json={"venue_name": "ঢাকা"}).json()["venue_name"] == "ঢাকা"
    assert raw_client.patch(f"{U}/events/{ev['id']}", headers=h, json={"end_time": (now - timedelta(days=1)).isoformat()}).status_code == 400
    t = raw_client.post(f"{U}/events/{ev['id']}/tiers", headers=h, json={"tier_name": "gen", "price": 10, "quantity_available": 5}).json()
    assert raw_client.patch(f"{U}/events/{ev['id']}/tiers/{t['id']}", headers=h, json={"price": 20}).json()["price"] == 20
    assert raw_client.delete(f"{U}/events/{ev['id']}/tiers/{t['id']}", headers=h).status_code == 204
    assert raw_client.post(f"{U}/events/{ev['id']}/cancel", headers=h).json()["is_active"] is False

    art = Article(headline="h", slug="h", primary_category_id=cat, created_by=u.id, status="published")
    db_session.add(art)
    db_session.commit()
    c = raw_client.post(f"{U}/engagement/comments", headers=h, json={"article_id": art.id, "body": "প্রথম"}).json()
    assert raw_client.patch(f"{U}/engagement/comments/{c['id']}", headers=h, json={"body": "সংশোধিত"}).json()["body"] == "সংশোধিত"
    assert raw_client.patch(f"{U}/engagement/comments/{c['id']}", headers=ho, json={"body": "x"}).status_code == 403
    assert raw_client.patch(f"{U}/engagement/comments/{c['id']}", headers=h, json={"body": "  "}).status_code == 400


# ───────── সম্পাদকীয় ইন্টিগ্রিটি / মাল্টিমিডিয়া ─────────


def test_integrity_crud(client, db_session, cat):
    u = make_user_with_roles(db_session, "i@x.com", ["reporter"])
    art = Article(headline="h", slug="h", primary_category_id=cat, created_by=u.id, status="published")
    db_session.add(art)
    db_session.commit()
    fc = client.post(f"{E}/integrity/fact-checks", json={"claim": "c", "rating": "false", "review_body": "b"}).json()
    assert client.patch(f"{E}/integrity/fact-checks/{fc['id']}", json={"rating": "true"}).json()["rating"] == "true"
    assert client.delete(f"{E}/integrity/fact-checks/{fc['id']}").status_code == 204
    co = client.post(f"{E}/integrity/articles/{art.id}/corrections", json={"editor_note": "n"}).json()
    assert client.patch(f"{E}/integrity/corrections/{co['id']}", json={"editor_note": "m"}).json()["id"] == co["id"]
    assert client.delete(f"{E}/integrity/corrections/{co['id']}").status_code == 204
    acc = client.post(f"{E}/integrity/social-accounts", json={"platform": "facebook", "account_handle": "@a", "access_token": "tok"}).json()
    assert client.patch(f"{E}/integrity/social-accounts/{acc['id']}", json={"account_handle": "@b"}).json()["account_handle"] == "@b"
    post = client.post(f"{E}/integrity/articles/{art.id}/social-posts", json={"social_account_id": acc["id"], "custom_text": "x"}).json()
    assert client.patch(f"{E}/integrity/social-posts/{post['id']}", json={"custom_text": "y"}).json()["custom_text"] == "y"
    assert client.delete(f"{E}/integrity/social-posts/{post['id']}").status_code == 204
    ws = client.post(f"{E}/integrity/wire-sources", json={"name": "AP", "source_type": "ap"}).json()
    assert client.patch(f"{E}/integrity/wire-sources/{ws['id']}", json={"name": "BSS"}).json()["name"] == "BSS"
    assert client.delete(f"{E}/integrity/wire-sources/{ws['id']}").status_code == 204
    sp = client.post(f"{E}/integrity/syndication-partners", json={"partner_name": "p"}).json()
    k = client.post(f"{E}/integrity/syndication-partners/{sp['id']}/rotate-key").json()["api_key"]
    assert k != sp["api_key"]
    assert client.patch(f"{E}/integrity/syndication-partners/{sp['id']}", json={"content_delay_hours": 2}).json()["content_delay_hours"] == 2
    assert client.delete(f"{E}/integrity/syndication-partners/{sp['id']}").status_code == 204


def test_multimedia_crud(client, cat):
    M = f"{E}/multimedia"
    p = client.post(f"{M}/podcasts", json={"title": "p", "slug": "p1"}).json()
    assert client.patch(f"{M}/podcasts/{p['id']}", json={"title": "নতুন"}).json()["title"] == "নতুন"
    ep = client.post(f"{M}/podcasts/{p['id']}/episodes", json={"title": "e", "slug": "e1"}).json()
    assert client.patch(f"{M}/episodes/{ep['id']}", json={"episode_number": 2}).json()["episode_number"] == 2
    assert len(client.get(f"{M}/podcasts/{p['id']}/episodes").json()) == 1
    assert client.delete(f"{M}/episodes/{ep['id']}").status_code == 204
    assert client.delete(f"{M}/podcasts/{p['id']}").status_code == 204

    le = client.post(f"{M}/live-events", json={"title": "l", "slug": "l1", "primary_category_id": cat, "start_time": datetime.utcnow().isoformat()}).json()
    assert client.patch(f"{M}/live-events/{le['id']}", json={"title": "লাইভ"}).json()["title"] == "লাইভ"
    client.post(f"{M}/live-events/{le['id']}/start")
    up = client.post(f"{M}/live-events/{le['id']}/updates", json={"content": {"type": "text", "text": "x"}}).json()
    assert client.patch(f"{M}/live-events/{le['id']}/updates/{up['id']}", json={"is_pinned": True}).json()["is_pinned"] is True
    assert client.delete(f"{M}/live-events/{le['id']}").status_code == 409
    le2 = client.post(f"{M}/live-events", json={"title": "l", "slug": "l2", "primary_category_id": cat, "start_time": datetime.utcnow().isoformat()}).json()
    assert client.delete(f"{M}/live-events/{le2['id']}").status_code == 204
