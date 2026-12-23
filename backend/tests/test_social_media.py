def _auth_headers(client, email="social-editor@example.com"):
    client.post(
        "/api/v1/auth/register",
        json={"first_name": "S", "last_name": "E", "email": email, "password": "testpass123"},
    )
    login = client.post("/api/v1/auth/login", json={"email": email, "password": "testpass123"})
    token = login.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def _published_article(client, slug, headers):
    category_id = client.post(
        "/api/v1/admin/taxonomy/categories", json={"name": f"cat-{slug}", "slug": f"soc-cat-{slug}"}
    ).json()["id"]
    article_id = client.post(
        "/api/v1/editorial/articles/",
        headers=headers,
        json={"headline": "সোশ্যাল টেস্ট", "slug": slug, "primary_category_id": category_id},
    ).json()["id"]
    client.post(f"/api/v1/editorial/articles/{article_id}/publish")
    return article_id


def test_connect_social_account(client):
    headers = _auth_headers(client)
    resp = client.post(
        "/api/v1/editorial/integrity/social-accounts",
        headers=headers,
        json={"platform": "twitter", "account_handle": "@newsplatform", "access_token": "fake_token_123"},
    )
    assert resp.status_code == 201
    assert "access_token" not in resp.json()  # sensitive field response-এ নেই


def test_list_social_accounts(client):
    headers = _auth_headers(client, email="list-social@example.com")
    client.post(
        "/api/v1/editorial/integrity/social-accounts",
        headers=headers,
        json={"platform": "facebook", "account_handle": "NewsPage", "access_token": "fake"},
    )
    resp = client.get("/api/v1/editorial/integrity/social-accounts")
    assert len(resp.json()) >= 1


def test_disconnect_social_account(client):
    headers = _auth_headers(client, email="disconnect-social@example.com")
    account = client.post(
        "/api/v1/editorial/integrity/social-accounts",
        headers=headers,
        json={"platform": "linkedin", "account_handle": "NewsOrg", "access_token": "fake"},
    ).json()

    client.delete(f"/api/v1/editorial/integrity/social-accounts/{account['id']}")

    resp = client.get("/api/v1/editorial/integrity/social-accounts")
    assert not any(a["id"] == account["id"] for a in resp.json())


def test_create_and_publish_social_post(client):
    headers = _auth_headers(client, email="post-social@example.com")
    article_id = _published_article(client, "social-post-article", headers)

    account = client.post(
        "/api/v1/editorial/integrity/social-accounts",
        headers=headers,
        json={"platform": "twitter", "account_handle": "@test", "access_token": "fake"},
    ).json()

    create_resp = client.post(
        f"/api/v1/editorial/integrity/articles/{article_id}/social-posts",
        json={"social_account_id": account["id"], "custom_text": "নতুন খবর পড়ো!"},
    )
    assert create_resp.status_code == 201
    assert create_resp.json()["status"] == "pending"

    post_id = create_resp.json()["id"]
    publish_resp = client.post(f"/api/v1/editorial/integrity/social-posts/{post_id}/publish")
    assert publish_resp.status_code == 200
    assert publish_resp.json()["status"] == "posted"
    assert publish_resp.json()["external_post_id"] is not None


def test_cannot_republish_posted(client):
    headers = _auth_headers(client, email="republish@example.com")
    article_id = _published_article(client, "republish-article", headers)
    account = client.post(
        "/api/v1/editorial/integrity/social-accounts",
        headers=headers,
        json={"platform": "twitter", "account_handle": "@test2", "access_token": "fake"},
    ).json()
    post = client.post(
        f"/api/v1/editorial/integrity/articles/{article_id}/social-posts",
        json={"social_account_id": account["id"]},
    ).json()

    client.post(f"/api/v1/editorial/integrity/social-posts/{post['id']}/publish")
    second = client.post(f"/api/v1/editorial/integrity/social-posts/{post['id']}/publish")
    assert second.status_code == 400


def test_list_article_social_posts(client):
    headers = _auth_headers(client, email="list-posts@example.com")
    article_id = _published_article(client, "list-posts-article", headers)
    account = client.post(
        "/api/v1/editorial/integrity/social-accounts",
        headers=headers,
        json={"platform": "facebook", "account_handle": "test", "access_token": "fake"},
    ).json()
    client.post(
        f"/api/v1/editorial/integrity/articles/{article_id}/social-posts",
        json={"social_account_id": account["id"]},
    )

    resp = client.get(f"/api/v1/editorial/integrity/articles/{article_id}/social-posts")
    assert len(resp.json()) == 1