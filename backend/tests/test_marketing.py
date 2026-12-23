def _auth_headers(client, email="notif-user@example.com"):
    client.post(
        "/api/v1/auth/register",
        json={"first_name": "Notif", "last_name": "User", "email": email, "password": "testpass123"},
    )
    login = client.post("/api/v1/auth/login", json={"email": email, "password": "testpass123"})
    token = login.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def test_send_and_list_notification(client):
    headers = _auth_headers(client)
    user_id = client.get("/api/v1/user/profile/me", headers=headers).json()["id"]

    send_resp = client.post(
        "/api/v1/admin/marketing/notifications",
        json={"user_id": user_id, "type": "test", "title": "স্বাগতম!"},
    )
    assert send_resp.status_code == 201

    list_resp = client.get("/api/v1/user/notifications/", headers=headers)
    assert len(list_resp.json()) == 1
    assert list_resp.json()[0]["title"] == "স্বাগতম!"
    assert list_resp.json()[0]["read_at"] is None


def test_mark_notification_as_read(client):
    headers = _auth_headers(client, email="mark-read@example.com")
    user_id = client.get("/api/v1/user/profile/me", headers=headers).json()["id"]

    notif_id = client.post(
        "/api/v1/admin/marketing/notifications",
        json={"user_id": user_id, "type": "test", "title": "টেস্ট"},
    ).json()["id"]

    read_resp = client.post(f"/api/v1/user/notifications/{notif_id}/read", headers=headers)
    assert read_resp.status_code == 200
    assert read_resp.json()["read_at"] is not None

    unread_list = client.get("/api/v1/user/notifications/?unread_only=true", headers=headers)
    assert len(unread_list.json()) == 0


def test_create_poll_and_vote(client):
    headers = _auth_headers(client, email="poll-voter@example.com")

    poll_resp = client.post(
        "/api/v1/admin/marketing/polls",
        json={
            "question": "আপনার প্রিয় খেলা কী?",
            "options": [{"option_text": "ক্রিকেট"}, {"option_text": "ফুটবল"}],
        },
    )
    assert poll_resp.status_code == 201
    poll = poll_resp.json()
    option_id = poll["options"][0]["id"]

    vote_resp = client.post(
        f"/api/v1/user/notifications/polls/{poll['id']}/vote",
        headers=headers,
        json={"poll_option_id": option_id},
    )
    assert vote_resp.status_code == 200
    assert vote_resp.json()["total_votes"] == 1
    assert vote_resp.json()["options"][0]["vote_count"] == 1


def test_duplicate_vote_rejected(client):
    headers = _auth_headers(client, email="dup-voter@example.com")
    poll = client.post(
        "/api/v1/admin/marketing/polls",
        json={"question": "টেস্ট?", "options": [{"option_text": "হ্যাঁ"}, {"option_text": "না"}]},
    ).json()
    option_id = poll["options"][0]["id"]

    client.post(
        f"/api/v1/user/notifications/polls/{poll['id']}/vote",
        headers=headers,
        json={"poll_option_id": option_id},
    )
    second = client.post(
        f"/api/v1/user/notifications/polls/{poll['id']}/vote",
        headers=headers,
        json={"poll_option_id": option_id},
    )
    assert second.status_code == 400