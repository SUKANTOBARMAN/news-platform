from tests.conftest import publish_via_workflow


def _auth_headers(client, email="editor@example.com"):
    client.post(
        "/api/v1/auth/register",
        json={"first_name": "Ed", "last_name": "Itor", "email": email, "password": "testpass123"},
    )
    login = client.post("/api/v1/auth/login", json={"email": email, "password": "testpass123"})
    token = login.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def _category(client):
    resp = client.post("/api/v1/admin/taxonomy/categories", json={"name": "জাতীয়", "slug": "national"})
    return resp.json()["id"]


def test_create_article(client):
    headers = _auth_headers(client)
    category_id = _category(client)

    resp = client.post(
        "/api/v1/editorial/articles/",
        headers=headers,
        json={"headline": "টেস্ট আর্টিকেল", "slug": "test-article", "primary_category_id": category_id},
    )
    assert resp.status_code == 201
    body = resp.json()
    assert body["status"] == "draft"
    assert len(body["authors"]) == 1
    assert body["authors"][0]["is_primary"] is True


def test_duplicate_slug_rejected(client):
    headers = _auth_headers(client)
    category_id = _category(client)
    payload = {"headline": "প্রথম", "slug": "dup-slug", "primary_category_id": category_id}
    client.post("/api/v1/editorial/articles/", headers=headers, json=payload)
    second = client.post("/api/v1/editorial/articles/", headers=headers, json=payload)
    assert second.status_code == 400


def test_publish_workflow_and_public_visibility(client):
    headers = _auth_headers(client)
    category_id = _category(client)

    create_resp = client.post(
        "/api/v1/editorial/articles/",
        headers=headers,
        json={"headline": "প্রকাশযোগ্য খবর", "slug": "publish-me", "primary_category_id": category_id},
    )
    article_id = create_resp.json()["id"]

    not_yet = client.get("/api/v1/public/articles/publish-me")
    assert not_yet.status_code == 404

    publish_resp = publish_via_workflow(client, article_id, headers)
    assert publish_resp.status_code == 200
    assert publish_resp.json()["status"] == "published"
    assert publish_resp.json()["published_at"] is not None

    double = client.post(f"/api/v1/editorial/articles/{article_id}/publish", headers=headers)
    assert double.status_code == 400

    public_resp = client.get("/api/v1/public/articles/publish-me")
    assert public_resp.status_code == 200
    assert public_resp.json()["view_count"] == 1


def test_add_and_reorder_blocks(client):
    headers = _auth_headers(client)
    category_id = _category(client)
    article_id = client.post(
        "/api/v1/editorial/articles/",
        headers=headers,
        json={"headline": "ব্লক টেস্ট", "slug": "block-test", "primary_category_id": category_id},
    ).json()["id"]

    b1 = client.post(
        f"/api/v1/editorial/articles/{article_id}/blocks",
        json={"block_type": "paragraph", "content": {"text": "প্রথম"}, "sort_order": 0},
    ).json()
    b2 = client.post(
        f"/api/v1/editorial/articles/{article_id}/blocks",
        json={"block_type": "paragraph", "content": {"text": "দ্বিতীয়"}, "sort_order": 1},
    ).json()

    reorder_resp = client.put(
        f"/api/v1/editorial/articles/{article_id}/blocks/reorder",
        json={"block_ids_in_order": [b2["id"], b1["id"]]},
    )
    assert reorder_resp.status_code == 204

    detail = client.get(f"/api/v1/editorial/articles/{article_id}").json()
    assert detail["blocks"][0]["id"] == b2["id"]


def test_tag_assignment(client):
    headers = _auth_headers(client)
    category_id = _category(client)
    article_id = client.post(
        "/api/v1/editorial/articles/",
        headers=headers,
        json={"headline": "ট্যাগ টেস্ট", "slug": "tag-test", "primary_category_id": category_id},
    ).json()["id"]

    tag_id = client.post(
        "/api/v1/admin/taxonomy/tags", json={"name": "নির্বাচন", "slug": "election"}
    ).json()["id"]

    resp = client.put(f"/api/v1/editorial/articles/{article_id}/tags", json={"tag_ids": [tag_id]})
    assert resp.status_code == 200


def test_editorial_lock_conflict(client):
    headers1 = _auth_headers(client, email="editor1@example.com")
    headers2 = _auth_headers(client, email="editor2@example.com")
    category_id = _category(client)
    article_id = client.post(
        "/api/v1/editorial/articles/",
        headers=headers1,
        json={"headline": "লক টেস্ট", "slug": "lock-test", "primary_category_id": category_id},
    ).json()["id"]

    lock1 = client.post(f"/api/v1/editorial/articles/{article_id}/lock", headers=headers1)
    assert lock1.status_code == 200

    lock2 = client.post(f"/api/v1/editorial/articles/{article_id}/lock", headers=headers2)
    assert lock2.status_code == 409

    release = client.delete(f"/api/v1/editorial/articles/{article_id}/lock", headers=headers1)
    assert release.status_code == 204

    lock2_again = client.post(f"/api/v1/editorial/articles/{article_id}/lock", headers=headers2)
    assert lock2_again.status_code == 200


def test_list_articles_by_category(client):
    headers = _auth_headers(client)
    category_id = _category(client)
    article_id = client.post(
        "/api/v1/editorial/articles/",
        headers=headers,
        json={"headline": "তালিকা টেস্ট", "slug": "list-test", "primary_category_id": category_id},
    ).json()["id"]
    publish_via_workflow(client, article_id, headers)

    resp = client.get("/api/v1/public/articles/?category_slug=national")
    assert resp.status_code == 200
    assert any(a["slug"] == "list-test" for a in resp.json())
