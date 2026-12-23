def _auth_headers(client, email="follower@example.com"):
    client.post(
        "/api/v1/auth/register",
        json={"first_name": "Follow", "last_name": "Er", "email": email, "password": "testpass123"},
    )
    login = client.post("/api/v1/auth/login", json={"email": email, "password": "testpass123"})
    token = login.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def test_list_my_followings(client):
    headers = _auth_headers(client)
    category_id = client.post(
        "/api/v1/admin/taxonomy/categories", json={"name": "টেস্ট", "slug": "follow-test-cat"}
    ).json()["id"]

    client.post(
        "/api/v1/user/engagement/follow",
        headers=headers,
        json={"followable_id": category_id, "followable_type": "Category"},
    )

    resp = client.get("/api/v1/user/engagement/following", headers=headers)
    assert resp.status_code == 200
    assert len(resp.json()) == 1
    assert resp.json()[0]["followable_id"] == category_id


def test_check_following_true_and_false(client):
    headers = _auth_headers(client, email="checker@example.com")
    category_id = client.post(
        "/api/v1/admin/taxonomy/categories", json={"name": "চেক", "slug": "check-cat"}
    ).json()["id"]

    not_following = client.get(
        "/api/v1/user/engagement/following/check",
        headers=headers,
        params={"followable_type": "Category", "followable_id": category_id},
    )
    assert not_following.json()["is_following"] is False

    client.post(
        "/api/v1/user/engagement/follow",
        headers=headers,
        json={"followable_id": category_id, "followable_type": "Category"},
    )

    is_following = client.get(
        "/api/v1/user/engagement/following/check",
        headers=headers,
        params={"followable_type": "Category", "followable_id": category_id},
    )
    assert is_following.json()["is_following"] is True


def test_filter_followings_by_type(client):
    headers = _auth_headers(client, email="filter-follower@example.com")
    category_id = client.post(
        "/api/v1/admin/taxonomy/categories", json={"name": "ফিল্টার", "slug": "filter-follow-cat"}
    ).json()["id"]
    topic_id = client.post(
        "/api/v1/admin/taxonomy/topics", json={"name": "টেস্ট টপিক", "slug": "filter-follow-topic"}
    ).json()["id"]

    client.post(
        "/api/v1/user/engagement/follow",
        headers=headers,
        json={"followable_id": category_id, "followable_type": "Category"},
    )
    client.post(
        "/api/v1/user/engagement/follow",
        headers=headers,
        json={"followable_id": topic_id, "followable_type": "Topic"},
    )

    category_only = client.get(
        "/api/v1/user/engagement/following",
        headers=headers,
        params={"followable_type": "Category"},
    )
    assert len(category_only.json()) == 1
    assert category_only.json()[0]["followable_type"] == "Category"