"""ধাপ ৪: refresh/logout/সেশন, পাসওয়ার্ড রিসেট, ইমেইল যাচাই, অডিট লগ, সফট-ডিলিট/রিসাইকেল বিন।"""
import re
from datetime import timedelta

import pytest

from app.models.user import RefreshToken
from app.services import mailer
from app.services.auth_service import utcnow
from tests.conftest import make_user_with_roles, token_for

AUTH = "/api/v1/auth"
A = "/api/v1/admin"
U = "/api/v1/user"


@pytest.fixture(autouse=True)
def _clear_outbox():
    mailer.outbox.clear()


def _login(c, email, pw="testpass123", ua="Mozilla/5.0 (Windows NT 10) Chrome/120"):
    r = c.post(f"{AUTH}/login", json={"email": email, "password": pw}, headers={"user-agent": ua})
    assert r.status_code == 200, r.text
    return r.json()


def _bearer(t):
    return {"Authorization": f"Bearer {t['access_token']}"}


def _token_from_mail(idx=-1):
    return re.search(r"token=([\w\-]+)", mailer.outbox[idx]["body"]).group(1)


def test_login_returns_refresh_and_rotation_with_reuse_detection(raw_client, db_session):
    make_user_with_roles(db_session, "a@x.com", ["reporter"])
    t = _login(raw_client, "a@x.com")
    assert t["refresh_token"] and t["expires_in"] > 0
    r = raw_client.post(f"{AUTH}/refresh", json={"refresh_token": t["refresh_token"]})
    assert r.status_code == 200
    t2 = r.json()
    assert t2["refresh_token"] != t["refresh_token"]
    assert raw_client.get(f"{U}/profile/me", headers=_bearer(t2)).status_code == 200
    # পুরোনো (বাতিল) টোকেন আবার — চুরির সংকেত: নতুনটিও মরে যায়
    assert raw_client.post(f"{AUTH}/refresh", json={"refresh_token": t["refresh_token"]}).status_code == 401
    assert raw_client.post(f"{AUTH}/refresh", json={"refresh_token": t2["refresh_token"]}).status_code == 401
    assert raw_client.post(f"{AUTH}/refresh", json={"refresh_token": "garbage"}).status_code == 401


def test_refresh_expired_or_inactive_user(raw_client, db_session):
    u = make_user_with_roles(db_session, "e@x.com", ["reporter"])
    t = _login(raw_client, "e@x.com")
    row = db_session.query(RefreshToken).filter_by(user_id=u.id).one()
    row.expires_at = utcnow() - timedelta(minutes=1)
    db_session.commit()
    assert raw_client.post(f"{AUTH}/refresh", json={"refresh_token": t["refresh_token"]}).status_code == 401
    t = _login(raw_client, "e@x.com")
    u.is_active = False
    db_session.commit()
    assert raw_client.post(f"{AUTH}/refresh", json={"refresh_token": t["refresh_token"]}).status_code == 401


def test_logout_and_logout_all(raw_client, db_session):
    make_user_with_roles(db_session, "l@x.com", ["reporter"])
    t1, t2 = _login(raw_client, "l@x.com"), _login(raw_client, "l@x.com")
    assert raw_client.post(f"{AUTH}/logout", json={"refresh_token": t1["refresh_token"]}).status_code == 204
    assert raw_client.post(f"{AUTH}/logout", json={"refresh_token": t1["refresh_token"]}).status_code == 204  # ইডেমপোটেন্ট
    assert raw_client.post(f"{AUTH}/refresh", json={"refresh_token": t1["refresh_token"]}).status_code == 401
    assert raw_client.post(f"{AUTH}/refresh", json={"refresh_token": t2["refresh_token"]}).status_code == 200
    t3 = _login(raw_client, "l@x.com")
    assert raw_client.get(f"{U}/profile/me", headers=_bearer(t3)).status_code == 200
    assert raw_client.post(f"{AUTH}/logout-all", headers=_bearer(t3)).status_code == 204
    # এখনকার access token-ও সঙ্গে সঙ্গে বাতিল
    assert raw_client.get(f"{U}/profile/me", headers=_bearer(t3)).status_code == 401
    assert raw_client.post(f"{AUTH}/refresh", json={"refresh_token": t3["refresh_token"]}).status_code == 401


def test_sessions_list_and_revoke(raw_client, db_session):
    make_user_with_roles(db_session, "s@x.com", ["reporter"])
    me = _login(raw_client, "s@x.com", ua="Mozilla/5.0 (Windows NT 10) Chrome/120")
    other = _login(raw_client, "s@x.com", ua="Mozilla/5.0 (iPhone) Safari/605")
    # একটি সেশন ঘুরলেও তালিকায় একটাই থাকে
    other = raw_client.post(f"{AUTH}/refresh", json={"refresh_token": other["refresh_token"]}).json()
    rows = raw_client.get(f"{AUTH}/sessions", headers=_bearer(me)).json()
    assert len(rows) == 2
    cur = [r for r in rows if r["is_current"]]
    assert len(cur) == 1 and cur[0]["device_label"] == "Chrome · Windows"
    oth = next(r for r in rows if not r["is_current"])
    assert oth["device_label"] == "Safari · iPhone"
    assert raw_client.delete(f"{AUTH}/sessions/{oth['family_id']}", headers=_bearer(me)).status_code == 204
    assert raw_client.post(f"{AUTH}/refresh", json={"refresh_token": other["refresh_token"]}).status_code == 401
    assert raw_client.delete(f"{AUTH}/sessions/nope", headers=_bearer(me)).status_code == 404
    assert len(raw_client.get(f"{AUTH}/sessions", headers=_bearer(me)).json()) == 1


def test_forgot_and_reset_password(raw_client, db_session):
    make_user_with_roles(db_session, "r@x.com", ["reporter"])
    old = _login(raw_client, "r@x.com")
    assert raw_client.post(f"{AUTH}/forgot-password", json={"email": "nobody@x.com"}).status_code == 204
    assert mailer.outbox == []  # অজানা ইমেইলে কিছু যায় না, কিন্তু উত্তর একই
    assert raw_client.post(f"{AUTH}/forgot-password", json={"email": "r@x.com"}).status_code == 204
    assert len(mailer.outbox) == 1 and mailer.outbox[0]["to"] == "r@x.com"
    tok = _token_from_mail()
    assert raw_client.post(f"{AUTH}/reset-password", json={"token": tok, "new_password": "short"}).status_code == 422
    r = raw_client.post(f"{AUTH}/reset-password", json={"token": tok, "new_password": "brandnewpass1"})
    assert r.status_code == 204
    assert raw_client.post(f"{AUTH}/reset-password", json={"token": tok, "new_password": "anotherpass12"}).status_code == 400  # একবারই
    assert raw_client.post(f"{AUTH}/login", json={"email": "r@x.com", "password": "testpass123"}).status_code == 401
    _login(raw_client, "r@x.com", "brandnewpass1")
    # রিসেটের আগের সব সেশন মৃত
    assert raw_client.get(f"{U}/profile/me", headers=_bearer(old)).status_code == 401
    assert raw_client.post(f"{AUTH}/refresh", json={"refresh_token": old["refresh_token"]}).status_code == 401


def test_reset_token_expired_and_new_request_voids_old(raw_client, db_session):
    from app.models.user import AuthToken
    make_user_with_roles(db_session, "x@x.com", ["reporter"])
    raw_client.post(f"{AUTH}/forgot-password", json={"email": "x@x.com"})
    first = _token_from_mail()
    raw_client.post(f"{AUTH}/forgot-password", json={"email": "x@x.com"})
    second = _token_from_mail()
    assert raw_client.post(f"{AUTH}/reset-password", json={"token": first, "new_password": "brandnewpass1"}).status_code == 400
    for row in db_session.query(AuthToken).all():
        row.expires_at = utcnow() - timedelta(minutes=1)
    db_session.commit()
    assert raw_client.post(f"{AUTH}/reset-password", json={"token": second, "new_password": "brandnewpass1"}).status_code == 400


def test_email_verification_flow(raw_client):
    r = raw_client.post(f"{AUTH}/register", json={"first_name": "ক", "last_name": "খ", "email": "v@x.com", "password": "password123"})
    assert r.status_code == 201 and r.json()["email_verified_at"] is None
    assert mailer.outbox[-1]["to"] == "v@x.com" and "verify-email?token=" in mailer.outbox[-1]["body"]
    t = _login(raw_client, "v@x.com", "password123")
    assert raw_client.post(f"{AUTH}/verify-email/resend", headers=_bearer(t)).status_code == 204
    tok = _token_from_mail()
    assert raw_client.post(f"{AUTH}/verify-email", json={"token": "bad"}).status_code == 400
    assert raw_client.post(f"{AUTH}/verify-email", json={"token": tok}).status_code == 204
    assert raw_client.get(f"{U}/profile/me", headers=_bearer(t)).json()["email_verified_at"] is not None
    assert raw_client.post(f"{AUTH}/verify-email/resend", headers=_bearer(t)).status_code == 400
    # রিসেট-লিংক দিয়ে ইমেইল-যাচাই চলে না (purpose আলাদা)
    raw_client.post(f"{AUTH}/forgot-password", json={"email": "v@x.com"})
    assert raw_client.post(f"{AUTH}/verify-email", json={"token": _token_from_mail()}).status_code == 400


def test_change_password_returns_new_tokens_and_kills_others(raw_client, db_session):
    make_user_with_roles(db_session, "c@x.com", ["reporter"])
    here, there = _login(raw_client, "c@x.com"), _login(raw_client, "c@x.com")
    r = raw_client.post(f"{U}/profile/me/change-password", headers=_bearer(here),
                        json={"current_password": "testpass123", "new_password": "freshpassword9"})
    assert r.status_code == 200
    fresh = r.json()
    assert raw_client.get(f"{U}/profile/me", headers=_bearer(fresh)).status_code == 200
    assert raw_client.get(f"{U}/profile/me", headers=_bearer(here)).status_code == 401
    assert raw_client.post(f"{AUTH}/refresh", json={"refresh_token": there["refresh_token"]}).status_code == 401


def test_suspended_user_cannot_use_existing_tokens(raw_client, db_session):
    admin = make_user_with_roles(db_session, "adm@x.com", ["super_admin"])
    u = make_user_with_roles(db_session, "u@x.com", ["reporter"])
    t = _login(raw_client, "u@x.com")
    assert raw_client.post(f"{A}/users/{u.id}/suspend", headers=token_for(admin)).status_code == 200
    assert raw_client.get(f"{U}/profile/me", headers=_bearer(t)).status_code == 401
    assert raw_client.post(f"{AUTH}/refresh", json={"refresh_token": t["refresh_token"]}).status_code == 401


# ───────── অডিট লগ ─────────


def test_audit_log_records_diff_and_masks_secrets(raw_client, db_session):
    admin = make_user_with_roles(db_session, "au@x.com", ["super_admin"])
    h = token_for(admin)
    pid = raw_client.post(f"{A}/billing/plans", headers=h, json={"name": "মাসিক", "slug": "m", "price": 100}).json()["id"]
    raw_client.patch(f"{A}/billing/plans/{pid}", headers=h, json={"price": 150})
    logs = raw_client.get(f"{A}/audit/logs", headers=h, params={"entity_type": "Plan", "entity_id": pid}).json()
    assert logs["total"] == 2
    upd = next(i for i in logs["items"] if i["action"] == "plans.updated")
    assert upd["old_data"] == {"price": 100.0} and upd["new_data"] == {"price": 150.0}
    assert upd["actor_name"].startswith("Test")
    cre = next(i for i in logs["items"] if i["action"] == "plans.created")
    assert cre["new_data"]["slug"] == "m"
    # গোপন মান মাস্ক
    w = raw_client.post(f"{A}/compliance/webhooks", headers=h, json={"name": "w", "target_url": "http://x.y", "event_type": "a.b"}).json()
    wl = raw_client.get(f"{A}/audit/logs", headers=h, params={"entity_type": "Webhook"}).json()["items"][0]
    assert wl["new_data"]["secret_key"] == "***" and w["secret_key"] not in str(wl)
    one = raw_client.get(f"{A}/audit/logs/{upd['id']}", headers=h)
    assert one.status_code == 200
    assert raw_client.get(f"{A}/audit/logs", headers=h, params={"q": "plans"}).json()["total"] == 2


def test_audit_requires_permission(raw_client, db_session):
    u = make_user_with_roles(db_session, "np@x.com", ["reporter"])
    assert raw_client.get(f"{A}/audit/logs", headers=token_for(u)).status_code == 403


def test_unauthenticated_changes_not_logged(raw_client, db_session):
    from app.models.compliance import ActivityLog
    raw_client.post(f"{AUTH}/register", json={"first_name": "ক", "last_name": "খ", "email": "n@x.com", "password": "password123"})
    assert db_session.query(ActivityLog).count() == 0


# ───────── সফট-ডিলিট / রিসাইকেল বিন ─────────


def test_soft_delete_trash_restore_purge(raw_client, db_session):
    admin = make_user_with_roles(db_session, "t@x.com", ["super_admin"])
    h = token_for(admin)
    pid = raw_client.post(f"{A}/settings/pages", headers=h, json={"title": "নীতি", "slug": "policy", "content": {"blocks": []}}).json()["id"]
    assert raw_client.get(f"/api/v1/public/settings/pages/policy").status_code == 200
    assert raw_client.delete(f"{A}/settings/pages/{pid}", headers=h).status_code == 204
    assert raw_client.get(f"{A}/settings/pages/{pid}", headers=h).status_code == 404
    assert raw_client.get(f"/api/v1/public/settings/pages/policy").status_code == 404
    assert all(p["id"] != pid for p in raw_client.get(f"{A}/settings/pages", headers=h).json())
    trash = raw_client.get(f"{A}/audit/trash", headers=h).json()
    assert len(trash) == 1 and trash[0]["kind"] == "page" and trash[0]["days_left"] == 30 and trash[0]["deleted_by_name"].startswith("Test")
    # লগে 'deleted' (purged নয়)
    acts = [i["action"] for i in raw_client.get(f"{A}/audit/logs", headers=h, params={"entity_type": "Page"}).json()["items"]]
    assert "pages.deleted" in acts
    assert raw_client.post(f"{A}/audit/trash/page/{pid}/restore", headers=h).status_code == 200
    assert raw_client.get(f"{A}/settings/pages/{pid}", headers=h).status_code == 200
    assert raw_client.get(f"{A}/audit/trash", headers=h).json() == []
    assert raw_client.post(f"{A}/audit/trash/page/{pid}/restore", headers=h).status_code == 404  # বিনে নেই
    raw_client.delete(f"{A}/settings/pages/{pid}", headers=h)
    assert raw_client.delete(f"{A}/audit/trash/page/{pid}", headers=h).status_code == 204
    assert raw_client.get(f"{A}/audit/trash", headers=h).json() == []
    assert raw_client.get(f"{A}/audit/trash", headers=h, params={"kind": "zzz"}).status_code == 400


def test_poll_podcast_classified_soft_delete_and_expiry_purge(raw_client, db_session):
    from app.models.settings import Page
    admin = make_user_with_roles(db_session, "p@x.com", ["super_admin"])
    h = token_for(admin)
    poll = raw_client.post(f"{A}/marketing/polls", headers=h, json={"question": "q?", "options": [{"option_text": "a"}, {"option_text": "b"}]}).json()
    pod = raw_client.post(f"/api/v1/editorial/multimedia/podcasts", headers=h, json={"title": "p", "slug": "p1"}).json()
    assert raw_client.delete(f"{A}/marketing/polls/{poll['id']}", headers=h).status_code == 204
    assert raw_client.delete(f"/api/v1/editorial/multimedia/podcasts/{pod['id']}", headers=h).status_code == 204
    kinds = {t["kind"] for t in raw_client.get(f"{A}/audit/trash", headers=h).json()}
    assert kinds == {"poll", "podcast"}
    # মেয়াদ পার হলে purge-expired মোছে
    from app.models.marketing import Poll
    row = db_session.execute(
        __import__("sqlalchemy").select(Poll).where(Poll.id == poll["id"]).execution_options(include_deleted=True)
    ).scalar_one()
    row.deleted_at = utcnow() - timedelta(days=31)
    db_session.commit()
    assert raw_client.post(f"{A}/audit/trash/purge-expired", headers=h).json() == {"purged": 1}
    assert {t["kind"] for t in raw_client.get(f"{A}/audit/trash", headers=h).json()} == {"podcast"}
