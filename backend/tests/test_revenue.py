from tests.conftest import publish_via_workflow


def _auth_headers(client, email="revenue-user@example.com"):
    client.post(
        "/api/v1/auth/register",
        json={"first_name": "Rev", "last_name": "User", "email": email, "password": "testpass123"},
    )
    login = client.post("/api/v1/auth/login", json={"email": email, "password": "testpass123"})
    token = login.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def _published_paywalled_article(client, slug, editor_headers, category_id):
    article_id = client.post(
        "/api/v1/editorial/articles/",
        headers=editor_headers,
        json={"headline": f"রেভিনিউ আর্টিকেল {slug}", "slug": slug, "primary_category_id": category_id, "is_paywalled": True},
    ).json()["id"]
    publish_via_workflow(client, article_id, editor_headers)
    return article_id


def test_subscribe_with_source_article_creates_attribution(client):
    editor_headers = _auth_headers(client, email="editor-rev@example.com")
    reader_headers = _auth_headers(client, email="reader-rev@example.com")
    category_id = client.post(
        "/api/v1/admin/taxonomy/categories", json={"name": "রেভিনিউ", "slug": "revenue-cat"}
    ).json()["id"]

    article_id = _published_paywalled_article(client, "revenue-source", editor_headers, category_id)
    plan_id = client.post(
        "/api/v1/admin/billing/plans",
        json={"name": "Rev Plan", "slug": "rev-plan", "price": 199, "features": []},
    ).json()["id"]

    resp = client.post(
        "/api/v1/user/billing/subscribe",
        headers=reader_headers,
        json={"plan_id": plan_id, "source_article_id": article_id},
    )
    assert resp.status_code == 201


def test_top_articles_by_revenue(client):
    editor_headers = _auth_headers(client, email="editor-top@example.com")
    reader1 = _auth_headers(client, email="top-reader1@example.com")
    reader2 = _auth_headers(client, email="top-reader2@example.com")
    category_id = client.post(
        "/api/v1/admin/taxonomy/categories", json={"name": "টপ", "slug": "top-cat"}
    ).json()["id"]

    popular_article = _published_paywalled_article(client, "popular-article", editor_headers, category_id)
    unpopular_article = _published_paywalled_article(client, "unpopular-article", editor_headers, category_id)

    plan_id = client.post(
        "/api/v1/admin/billing/plans",
        json={"name": "Top Plan", "slug": "top-plan", "price": 300, "features": []},
    ).json()["id"]

    client.post(
        "/api/v1/user/billing/subscribe", headers=reader1,
        json={"plan_id": plan_id, "source_article_id": popular_article},
    )
    plan_id2 = client.post(
        "/api/v1/admin/billing/plans",
        json={"name": "Top Plan 2", "slug": "top-plan-2", "price": 300, "features": []},
    ).json()["id"]
    client.post(
        "/api/v1/user/billing/subscribe", headers=reader2,
        json={"plan_id": plan_id2, "source_article_id": popular_article},
    )

    resp = client.get("/api/v1/admin/revenue/top-articles")
    assert resp.status_code == 200
    top = resp.json()[0]
    assert top["article_id"] == popular_article
    assert top["conversions"] == 2
    assert top["total_revenue"] == 600.0


def test_generate_snapshot(client):
    editor_headers = _auth_headers(client, email="editor-snap@example.com")
    reader_headers = _auth_headers(client, email="reader-snap@example.com")
    category_id = client.post(
        "/api/v1/admin/taxonomy/categories", json={"name": "স্ন্যাপশট", "slug": "snap-cat"}
    ).json()["id"]

    article_id = client.post(
        "/api/v1/editorial/articles/",
        headers=editor_headers,
        json={"headline": "স্ন্যাপশট আর্টিকেল", "slug": "snapshot-article", "primary_category_id": category_id},
    ).json()["id"]
    publish_via_workflow(client, article_id, editor_headers)

    # কয়েকবার পড়া (read_histories জেনারেট করতে)
    client.get("/api/v1/public/articles/snapshot-article", headers=reader_headers)
    client.get("/api/v1/public/articles/snapshot-article")

    from datetime import datetime, timezone
    today = datetime.now(timezone.utc).date().isoformat()  # ডেটা UTC-তে সংরক্ষিত — স্থানীয় টাইমজোন নয়

    resp = client.post(f"/api/v1/admin/revenue/snapshots/generate?snapshot_date={today}")
    assert resp.status_code == 200
    matching = [s for s in resp.json() if s["article_id"] == article_id]
    assert len(matching) == 1
    assert matching[0]["total_views"] == 2

    list_resp = client.get(f"/api/v1/admin/revenue/snapshots?article_id={article_id}")
    assert len(list_resp.json()) == 1
