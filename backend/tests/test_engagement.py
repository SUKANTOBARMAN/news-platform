def _auth_headers(client, email="reader@example.com"):
    client.post(
        "/api/v1/auth/register",
        json={"first_name": "Read", "last_name": "Er", "email": email, "password": "testpass123"},
    )
    login = client.post("/api/v1/auth/login", json={"email": email, "password": "testpass123"})
    token = login.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def _published_article(client, slug="engage-test"):
    editor_headers = _auth_headers(client, email="editor-eng@example.com")
    category_id = client.post(
        "/api/v1/admin/taxonomy/categories", json={"name": "টেস্ট", "slug": "test-cat"}
    ).json()["id"]
    article_id = client.post(
        "/api/v1/editorial/articles/",
        headers=editor_headers,
        json={"headline": "এনগেজমেন্ট টেস্ট", "slug": slug, "primary_category_id": category_id},
    ).json()["id"]
    from tests.conftest import publish_via_workflow
    publish_via_workflow(client, article_id, editor_headers)
    return article_id


def test_create_comment(client):
    headers = _auth_headers(client)
    article_id = _published_article(client)

    resp = client.post(
        "/api/v1/user/engagement/comments",
        headers=headers,
        json={"article_id": article_id, "body": "চমৎকার লেখা!"},
    )
    assert resp.status_code == 201
    body = resp.json()
    assert body["body"] == "চমৎকার লেখা!"
    assert body["parent_id"] is None


def test_reply_to_comment(client):
    headers = _auth_headers(client)
    article_id = _published_article(client, slug="reply-test")

    parent = client.post(
        "/api/v1/user/engagement/comments",
        headers=headers,
        json={"article_id": article_id, "body": "প্রথম কমেন্ট"},
    ).json()

    reply = client.post(
        "/api/v1/user/engagement/comments",
        headers=headers,
        json={"article_id": article_id, "parent_id": parent["id"], "body": "রিপ্লাই"},
    )
    assert reply.status_code == 201
    assert reply.json()["parent_id"] == parent["id"]


def test_delete_own_comment_only(client):
    headers1 = _auth_headers(client, email="user1@example.com")
    headers2 = _auth_headers(client, email="user2@example.com")
    article_id = _published_article(client, slug="delete-test")

    comment = client.post(
        "/api/v1/user/engagement/comments",
        headers=headers1,
        json={"article_id": article_id, "body": "আমার কমেন্ট"},
    ).json()

    forbidden = client.delete(f"/api/v1/user/engagement/comments/{comment['id']}", headers=headers2)
    assert forbidden.status_code == 403

    allowed = client.delete(f"/api/v1/user/engagement/comments/{comment['id']}", headers=headers1)
    assert allowed.status_code == 204


def test_public_comment_listing_excludes_deleted(client):
    headers = _auth_headers(client)
    article_id = _published_article(client, slug="list-comment-test")

    comment = client.post(
        "/api/v1/user/engagement/comments",
        headers=headers,
        json={"article_id": article_id, "body": "দেখা যাবে"},
    ).json()
    client.post(
        "/api/v1/user/engagement/comments",
        headers=headers,
        json={"article_id": article_id, "body": "মুছে ফেলা হবে"},
    )
    to_delete = client.post(
        "/api/v1/user/engagement/comments",
        headers=headers,
        json={"article_id": article_id, "body": "এটাও মুছবে"},
    ).json()
    client.delete(f"/api/v1/user/engagement/comments/{to_delete['id']}", headers=headers)

    resp = client.get("/api/v1/public/articles/list-comment-test/comments")
    bodies = [c["body"] for c in resp.json()]
    assert "দেখা যাবে" in bodies
    assert "এটাও মুছবে" not in bodies


def test_add_and_update_reaction(client):
    headers = _auth_headers(client)
    article_id = _published_article(client, slug="reaction-test")

    resp = client.post(
        f"/api/v1/user/engagement/articles/{article_id}/reactions",
        headers=headers,
        json={"reaction_type": "love"},
    )
    assert resp.status_code == 201
    assert resp.json() == {"created": True}

    update_resp = client.post(
        f"/api/v1/user/engagement/articles/{article_id}/reactions",
        headers=headers,
        json={"reaction_type": "angry"},
    )
    assert update_resp.json() == {"updated": True}


def test_bookmark_flow(client):
    headers = _auth_headers(client)
    article_id = _published_article(client, slug="bookmark-test")

    create_resp = client.post(
        "/api/v1/user/engagement/bookmarks",
        headers=headers,
        json={"article_id": article_id, "folder_name": "read_later"},
    )
    assert create_resp.status_code == 201

    duplicate = client.post(
        "/api/v1/user/engagement/bookmarks",
        headers=headers,
        json={"article_id": article_id},
    )
    assert duplicate.status_code == 400

    list_resp = client.get("/api/v1/user/engagement/bookmarks", headers=headers)
    assert len(list_resp.json()) == 1
    assert list_resp.json()[0]["folder_name"] == "read_later"

    delete_resp = client.delete(f"/api/v1/user/engagement/bookmarks/{article_id}", headers=headers)
    assert delete_resp.status_code == 204

    empty_list = client.get("/api/v1/user/engagement/bookmarks", headers=headers)
    assert len(empty_list.json()) == 0


def test_follow_and_unfollow_category(client):
    headers = _auth_headers(client)
    category_id = client.post(
        "/api/v1/admin/taxonomy/categories", json={"name": "খেলা", "slug": "sports-follow"}
    ).json()["id"]

    follow_resp = client.post(
        "/api/v1/user/engagement/follow",
        headers=headers,
        json={"followable_id": category_id, "followable_type": "Category"},
    )
    assert follow_resp.status_code == 201
    assert follow_resp.json() == {"followed": True}

    again = client.post(
        "/api/v1/user/engagement/follow",
        headers=headers,
        json={"followable_id": category_id, "followable_type": "Category"},
    )
    assert again.json() == {"already_following": True}

    unfollow_resp = client.delete(
        f"/api/v1/user/engagement/follow/Category/{category_id}", headers=headers
    )
    assert unfollow_resp.status_code == 204