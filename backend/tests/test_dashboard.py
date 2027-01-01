from datetime import datetime

from app.models.article import Article


def test_dashboard_requires_login(raw_client):
    assert raw_client.get("/api/v1/admin/dashboard/summary").status_code == 401


def test_dashboard_summary_shape(client):
    r = client.get("/api/v1/admin/dashboard/summary")
    assert r.status_code == 200
    body = r.json()
    for k in ("readers_today", "published_today", "in_review", "new_subscribers_7d", "new_users_7d", "queue", "activity"):
        assert k in body
