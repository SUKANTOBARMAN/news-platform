from tests.conftest import publish_via_workflow


def _auth_headers(client, email="translator@example.com"):
    client.post(
        "/api/v1/auth/register",
        json={"first_name": "T", "last_name": "R", "email": email, "password": "testpass123"},
    )
    login = client.post("/api/v1/auth/login", json={"email": email, "password": "testpass123"})
    token = login.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def _create_article(client, headers, slug, category_id):
    return client.post(
        "/api/v1/editorial/articles/",
        headers=headers,
        json={"headline": f"হেডলাইন {slug}", "slug": slug, "primary_category_id": category_id},
    ).json()["id"]


def test_link_and_list_translation(client):
    headers = _auth_headers(client)
    category_id = client.post(
        "/api/v1/admin/taxonomy/categories", json={"name": "trans-cat", "slug": "trans-cat"}
    ).json()["id"]

    bn_id = _create_article(client, headers, "bn-article", category_id)
    en_id = _create_article(client, headers, "en-article", category_id)

    resp = client.post(
        f"/api/v1/editorial/articles/{bn_id}/translations",
        headers=headers,
        json={"translated_article_id": en_id, "locale": "en"},
    )
    assert resp.status_code == 201

    list_resp = client.get(f"/api/v1/editorial/articles/{bn_id}/translations")
    assert len(list_resp.json()) == 1
    assert list_resp.json()[0]["locale"] == "en"


def test_embargo_blocks_publish(client):
    headers = _auth_headers(client, email="embargo-editor@example.com")
    category_id = client.post(
        "/api/v1/admin/taxonomy/categories", json={"name": "embargo-cat", "slug": "embargo-cat"}
    ).json()["id"]
    article_id = _create_article(client, headers, "embargoed-article", category_id)

    client.post(
        f"/api/v1/editorial/articles/{article_id}/embargo",
        headers=headers,
        json={"embargo_until": "2099-01-01T00:00:00", "reason": "কোর্ট অর্ডার"},
    )

    # ওয়ার্কফ্লো ধাপ পার হয়ে publish করার সময় embargo ব্লক করবে
    for to in ("in_review", "approved"):
        r = client.post(
            f"/api/v1/editorial/articles/{article_id}/transition",
            params={"new_status": to},
            headers=headers,
        )
        assert r.status_code == 200

    publish_resp = client.post(f"/api/v1/editorial/articles/{article_id}/publish", headers=headers)
    assert publish_resp.status_code == 400


def test_lift_embargo_allows_publish(client):
    headers = _auth_headers(client, email="lift-editor@example.com")
    category_id = client.post(
        "/api/v1/admin/taxonomy/categories", json={"name": "lift-cat", "slug": "lift-cat"}
    ).json()["id"]
    article_id = _create_article(client, headers, "lift-article", category_id)

    embargo = client.post(
        f"/api/v1/editorial/articles/{article_id}/embargo",
        headers=headers,
        json={"embargo_until": "2099-01-01T00:00:00"},
    ).json()

    client.post(f"/api/v1/editorial/articles/{article_id}/embargo/{embargo['id']}/lift", headers=headers)

    publish_resp = publish_via_workflow(client, article_id, headers)
    assert publish_resp.status_code == 200


def test_expired_embargo_does_not_block(client):
    headers = _auth_headers(client, email="expired-editor@example.com")
    category_id = client.post(
        "/api/v1/admin/taxonomy/categories", json={"name": "expired-cat", "slug": "expired-cat"}
    ).json()["id"]
    article_id = _create_article(client, headers, "expired-article", category_id)

    client.post(
        f"/api/v1/editorial/articles/{article_id}/embargo",
        headers=headers,
        json={"embargo_until": "2020-01-01T00:00:00"},  # অতীতের তারিখ
    )

    publish_resp = publish_via_workflow(client, article_id, headers)
    assert publish_resp.status_code == 200
