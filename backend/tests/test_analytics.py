from tests.conftest import publish_via_workflow


def _auth_headers(client, email="paywall-user@example.com"):
    client.post(
        "/api/v1/auth/register",
        json={"first_name": "Pay", "last_name": "Wall", "email": email, "password": "testpass123"},
    )
    login = client.post("/api/v1/auth/login", json={"email": email, "password": "testpass123"})
    token = login.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def _create_paywalled_article(client, slug, editor_headers, category_id):
    article_id = client.post(
        "/api/v1/editorial/articles/",
        headers=editor_headers,
        json={
            "headline": f"পেওয়াল আর্টিকেল {slug}",
            "slug": slug,
            "primary_category_id": category_id,
            "is_paywalled": True,
        },
    ).json()["id"]
    publish_via_workflow(client, article_id, editor_headers)
    return article_id


def test_free_article_no_login_needed(client):
    editor_headers = _auth_headers(client, email="editor-free@example.com")
    category_id = client.post(
        "/api/v1/admin/taxonomy/categories", json={"name": "ফ্রি", "slug": "free-cat"}
    ).json()["id"]
    article_id = client.post(
        "/api/v1/editorial/articles/",
        headers=editor_headers,
        json={"headline": "ফ্রি আর্টিকেল", "slug": "free-article", "primary_category_id": category_id},
    ).json()["id"]
    publish_via_workflow(client, article_id, editor_headers)

    resp = client.get("/api/v1/public/articles/free-article")
    assert resp.status_code == 200


def test_paywalled_article_requires_login(client):
    editor_headers = _auth_headers(client, email="editor-pw1@example.com")
    category_id = client.post(
        "/api/v1/admin/taxonomy/categories", json={"name": "পেওয়াল", "slug": "pw-cat"}
    ).json()["id"]
    _create_paywalled_article(client, "pw-article-1", editor_headers, category_id)

    # নিউজপেপার-স্টাইল সফট পেওয়াল: সার্চ ইঞ্জিনের জন্য ২০০ + কাটা কনটেন্ট, is_locked=True
    resp = client.get("/api/v1/public/articles/pw-article-1")
    assert resp.status_code == 200
    assert resp.json()["is_locked"] is True
    assert resp.json()["locked_reason"] == "login_required"


def test_paywall_meter_blocks_after_limit(client):
    editor_headers = _auth_headers(client, email="editor-pw2@example.com")
    reader_headers = _auth_headers(client, email="reader-meter@example.com")
    category_id = client.post(
        "/api/v1/admin/taxonomy/categories", json={"name": "মিটার", "slug": "meter-cat"}
    ).json()["id"]

    # ৩টা (FREE_ARTICLES_PER_MONTH) পড়া উচিত, ৪র্থটা ব্লক হবে
    for i in range(4):
        slug = f"meter-article-{i}"
        _create_paywalled_article(client, slug, editor_headers, category_id)

    for i in range(3):
        resp = client.get(f"/api/v1/public/articles/meter-article-{i}", headers=reader_headers)
        assert resp.status_code == 200

    blocked_resp = client.get("/api/v1/public/articles/meter-article-3", headers=reader_headers)
    assert blocked_resp.status_code == 200
    assert blocked_resp.json()["is_locked"] is True


def test_unlimited_entitlement_bypasses_meter(client):
    editor_headers = _auth_headers(client, email="editor-pw3@example.com")
    reader_headers = _auth_headers(client, email="reader-unlimited@example.com")
    category_id = client.post(
        "/api/v1/admin/taxonomy/categories", json={"name": "আনলিমিটেড", "slug": "unlimited-cat"}
    ).json()["id"]

    plan_id = client.post(
        "/api/v1/admin/billing/plans",
        json={"name": "Premium", "slug": "premium-unlimited", "price": 999, "features": ["unlimited_articles"]},
    ).json()["id"]
    subscribe_resp = client.post("/api/v1/user/billing/subscribe", headers=reader_headers, json={"plan_id": plan_id})
    assert subscribe_resp.status_code == 201  # আগে এটা চেক করা হয়নি, তাই বাগ ধরা পড়েনি

    for i in range(5):
        slug = f"unlimited-article-{i}"
        _create_paywalled_article(client, slug, editor_headers, category_id)
        resp = client.get(f"/api/v1/public/articles/{slug}", headers=reader_headers)
        assert resp.status_code == 200
