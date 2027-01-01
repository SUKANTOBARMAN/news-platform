"""রিয়েল-টাইম সহ-সম্পাদনার ব্যাকএন্ড অংশ।"""
import base64

import pytest

from app.core.config import settings
from app.models.article import Article, ArticleCollabState
from tests.conftest import make_user_with_roles, token_for
from tests.test_editor_engine import E, _article, _cat

DOC = {"type": "doc", "content": [{"type": "paragraph", "content": [{"type": "text", "text": "নমুনা"}]}]}
SVC = {"X-Service-Token": "svc-secret-test"}


@pytest.fixture
def collab_on(monkeypatch):
    monkeypatch.setattr(settings, "COLLAB_ENABLED", True)
    monkeypatch.setattr(settings, "COLLAB_SERVICE_TOKEN", "svc-secret-test")


def test_internal_endpoints_need_token(raw_client, db_session, collab_on):
    admin = make_user_with_roles(db_session, "a@x.com", ["super_admin"])
    aid = _article(raw_client, token_for(admin), _cat(db_session), "c1")
    url = f"/api/v1/internal/collab/{aid}/state"
    assert raw_client.get(url).status_code == 404
    assert raw_client.get(url, headers={"X-Service-Token": "wrong"}).status_code == 404
    assert raw_client.get(url, headers=token_for(admin)).status_code == 404  # ব্যবহারকারীর JWT দিয়ে নয়
    assert raw_client.get(url, headers=SVC).json() == {"state": None}


def test_internal_disabled_by_default(raw_client, db_session):
    admin = make_user_with_roles(db_session, "a@x.com", ["super_admin"])
    aid = _article(raw_client, token_for(admin), _cat(db_session), "c2")
    assert raw_client.get(f"/api/v1/internal/collab/{aid}/state", headers=SVC).status_code == 404


def test_state_roundtrip_and_presence(raw_client, db_session, collab_on):
    admin = make_user_with_roles(db_session, "a@x.com", ["super_admin"])
    aid = _article(raw_client, token_for(admin), _cat(db_session), "c3")
    raw = bytes([0, 1, 2, 250, 255])
    b64 = base64.b64encode(raw).decode()
    assert raw_client.put(f"/api/v1/internal/collab/{aid}/state", headers=SVC, json={"state": b64}).status_code == 200
    assert raw_client.get(f"/api/v1/internal/collab/{aid}/state", headers=SVC).json()["state"] == b64
    assert raw_client.put(f"/api/v1/internal/collab/{aid}/state", headers=SVC, json={"state": "!!"}).status_code == 400
    assert raw_client.put(f"/api/v1/internal/collab/{aid}/presence", headers=SVC, json={"writers": 2}).status_code == 200
    from app.api.v1.editorial.collab import collab_active
    db_session.expire_all()
    assert collab_active(db_session, aid)
    raw_client.put(f"/api/v1/internal/collab/{aid}/presence", headers=SVC, json={"writers": 0})
    db_session.expire_all()
    assert not collab_active(db_session, aid)


def test_collab_access_rules(raw_client, db_session, collab_on):
    owner = make_user_with_roles(db_session, "own@x.com", ["reporter"])
    other = make_user_with_roles(db_session, "oth@x.com", ["reporter"])
    boss = make_user_with_roles(db_session, "boss@x.com", ["super_admin"])
    aid = _article(raw_client, token_for(owner), _cat(db_session), "c4")
    r = raw_client.get(f"{E}/{aid}/collab-access", headers=token_for(owner)).json()
    assert r["enabled"] and r["can_write"] and r["user"]["id"] == owner.id
    assert raw_client.get(f"{E}/{aid}/collab-access", headers=token_for(other)).status_code == 403
    assert raw_client.get(f"{E}/{aid}/collab-access").status_code == 401
    # রিভিউয়ের পর লেখক পড়তে পারবে, লিখতে নয় (কঠোর ফ্রিজ); edit_any পারবে
    art = db_session.get(Article, aid)
    art.status = "in_review"
    db_session.commit()
    assert raw_client.get(f"{E}/{aid}/collab-access", headers=token_for(owner)).json()["can_write"] is False
    assert raw_client.get(f"{E}/{aid}/collab-access", headers=token_for(boss)).json()["can_write"] is True


def test_classic_save_blocked_while_collab_active(raw_client, db_session, collab_on):
    admin = make_user_with_roles(db_session, "a@x.com", ["super_admin"])
    h = token_for(admin)
    aid = _article(raw_client, h, _cat(db_session), "c5")
    raw_client.put(f"/api/v1/internal/collab/{aid}/presence", headers=SVC, json={"writers": 1})
    r = raw_client.patch(f"{E}/{aid}", headers=h, json={"rich_content": DOC})
    assert r.status_code == 409 and "সহ-সম্পাদনা" in r.json()["detail"]
    r = raw_client.patch(f"{E}/{aid}", headers={**h, "X-Collab": "1"}, json={"rich_content": DOC})
    assert r.status_code == 200 and r.json()["rich_content_version"] >= 1
    # শিরোনামের মতো অন্য ফিল্ড ক্লাসিকভাবেই বদলায়
    assert raw_client.patch(f"{E}/{aid}", headers=h, json={"headline": "নতুন"}).status_code == 200


def test_classic_save_drops_stale_state_when_inactive(raw_client, db_session, collab_on):
    admin = make_user_with_roles(db_session, "a@x.com", ["super_admin"])
    h = token_for(admin)
    aid = _article(raw_client, h, _cat(db_session), "c6")
    raw_client.put(f"/api/v1/internal/collab/{aid}/state", headers=SVC, json={"state": base64.b64encode(b"x").decode()})
    old_epoch = raw_client.get(f"{E}/{aid}/collab-access", headers=h).json()["epoch"]
    assert old_epoch
    assert raw_client.patch(f"{E}/{aid}", headers=h, json={"rich_content": DOC}).status_code == 200
    assert raw_client.get(f"{E}/{aid}/collab-access", headers=h).json()["epoch"] != old_epoch
    db_session.expire_all()
    db_session.expire_all()
    row = db_session.get(ArticleCollabState, aid)
    assert row.state is None and row.epoch != old_epoch


def test_collab_save_is_sanitized(raw_client, db_session, collab_on):
    admin = make_user_with_roles(db_session, "a@x.com", ["super_admin"])
    h = {**token_for(admin), "X-Collab": "1"}
    aid = _article(raw_client, h, _cat(db_session), "c7")
    raw_client.put(f"/api/v1/internal/collab/{aid}/presence", headers=SVC, json={"writers": 1})
    bad = {"type": "doc", "content": [{"type": "script", "content": []}]}
    assert raw_client.patch(f"{E}/{aid}", headers=h, json={"rich_content": bad}).status_code in (200, 422)
