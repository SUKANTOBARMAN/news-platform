def _auth_headers(client, email="host@example.com"):
    client.post(
        "/api/v1/auth/register",
        json={"first_name": "Host", "last_name": "User", "email": email, "password": "testpass123"},
    )
    login = client.post("/api/v1/auth/login", json={"email": email, "password": "testpass123"})
    token = login.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def test_create_podcast_and_episode(client):
    headers = _auth_headers(client)
    podcast_resp = client.post(
        "/api/v1/editorial/multimedia/podcasts",
        headers=headers,
        json={"title": "সাপ্তাহিক আলোচনা", "slug": "weekly-talk"},
    )
    assert podcast_resp.status_code == 201

    episode_resp = client.post(
        f"/api/v1/editorial/multimedia/podcasts/{podcast_resp.json()['id']}/episodes",
        json={"title": "প্রথম পর্ব", "slug": "episode-1", "episode_number": 1},
    )
    assert episode_resp.status_code == 201

    list_resp = client.get("/api/v1/public/multimedia/podcasts/weekly-talk/episodes")
    assert len(list_resp.json()) == 1
    assert list_resp.json()[0]["title"] == "প্রথম পর্ব"


def test_duplicate_podcast_slug_rejected(client):
    headers = _auth_headers(client, email="host2@example.com")
    client.post(
        "/api/v1/editorial/multimedia/podcasts", headers=headers,
        json={"title": "A", "slug": "dup-podcast"},
    )
    second = client.post(
        "/api/v1/editorial/multimedia/podcasts", headers=headers,
        json={"title": "B", "slug": "dup-podcast"},
    )
    assert second.status_code == 400


def test_public_podcast_listing(client):
    headers = _auth_headers(client, email="host3@example.com")
    client.post(
        "/api/v1/editorial/multimedia/podcasts", headers=headers,
        json={"title": "পাবলিক টেস্ট", "slug": "public-test-podcast"},
    )
    resp = client.get("/api/v1/public/multimedia/podcasts")
    assert any(p["slug"] == "public-test-podcast" for p in resp.json())


def test_live_event_lifecycle(client):
    headers = _auth_headers(client, email="reporter@example.com")
    category_id = client.post(
        "/api/v1/admin/taxonomy/categories", json={"name": "লাইভ", "slug": "live-cat"}
    ).json()["id"]

    create_resp = client.post(
        "/api/v1/editorial/multimedia/live-events",
        json={
            "title": "নির্বাচন লাইভ",
            "slug": "election-live",
            "primary_category_id": category_id,
            "start_time": "2026-08-25T10:00:00",
        },
    )
    assert create_resp.status_code == 201
    event_id = create_resp.json()["id"]
    assert create_resp.json()["status"] == "upcoming"

    # লাইভ শুরুর আগে আপডেট যোগ করা যাবে না
    blocked = client.post(
        f"/api/v1/editorial/multimedia/live-events/{event_id}/updates",
        headers=headers,
        json={"content": {"type": "text", "text": "শুরু হচ্ছে"}},
    )
    assert blocked.status_code == 400

    start_resp = client.post(f"/api/v1/editorial/multimedia/live-events/{event_id}/start")
    assert start_resp.json()["status"] == "live"

    update_resp = client.post(
        f"/api/v1/editorial/multimedia/live-events/{event_id}/updates",
        headers=headers,
        json={"content": {"type": "text", "text": "ভোট শুরু হয়েছে"}, "is_breaking": True},
    )
    assert update_resp.status_code == 201

    end_resp = client.post(f"/api/v1/editorial/multimedia/live-events/{event_id}/end")
    assert end_resp.json()["status"] == "ended"
    assert end_resp.json()["end_time"] is not None

    public_resp = client.get("/api/v1/public/multimedia/live-events/election-live")
    assert len(public_resp.json()["updates"]) == 1
    assert public_resp.json()["updates"][0]["content"]["text"] == "ভোট শুরু হয়েছে"


def test_live_events_filter_by_status(client):
    category_id = client.post(
        "/api/v1/admin/taxonomy/categories", json={"name": "ফিল্টার", "slug": "filter-cat"}
    ).json()["id"]
    client.post(
        "/api/v1/editorial/multimedia/live-events",
        json={
            "title": "আপকামিং ইভেন্ট", "slug": "upcoming-event",
            "primary_category_id": category_id, "start_time": "2026-09-01T10:00:00",
        },
    )
    resp = client.get("/api/v1/public/multimedia/live-events?status_filter=upcoming")
    assert any(e["slug"] == "upcoming-event" for e in resp.json())