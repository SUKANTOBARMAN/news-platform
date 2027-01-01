def _auth_headers(client, email="audio-editor@example.com"):
    client.post(
        "/api/v1/auth/register",
        json={"first_name": "A", "last_name": "E", "email": email, "password": "testpass123"},
    )
    login = client.post("/api/v1/auth/login", json={"email": email, "password": "testpass123"})
    token = login.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def _published_article(client, slug):
    headers = _auth_headers(client, email=f"editor-{slug}@example.com")
    category_id = client.post(
        "/api/v1/admin/taxonomy/categories", json={"name": f"cat-{slug}", "slug": f"audio-cat-{slug}"}
    ).json()["id"]
    article_id = client.post(
        "/api/v1/editorial/articles/",
        headers=headers,
        json={"headline": "অডিও আর্টিকেল", "slug": slug, "primary_category_id": category_id},
    ).json()["id"]
    from tests.conftest import publish_via_workflow
    publish_via_workflow(client, article_id, headers)  # সঠিক ওয়ার্কফ্লো (সরাসরি publish এখন আটকায়)
    return article_id


def test_request_audio_generation(client):
    article_id = _published_article(client, "audio-test-1")
    resp = client.post(f"/api/v1/editorial/multimedia/articles/{article_id}/audio")
    assert resp.status_code == 201
    assert resp.json()["status"] == "pending"


def test_duplicate_audio_request_rejected(client):
    article_id = _published_article(client, "audio-test-2")
    client.post(f"/api/v1/editorial/multimedia/articles/{article_id}/audio")
    second = client.post(f"/api/v1/editorial/multimedia/articles/{article_id}/audio")
    assert second.status_code == 400


def test_mark_audio_ready_and_public_fetch(client):
    article_id = _published_article(client, "audio-test-3")
    audio = client.post(f"/api/v1/editorial/multimedia/articles/{article_id}/audio").json()

    client.post(
        f"/api/v1/editorial/multimedia/audio/{audio['id']}/mark-ready",
        params={"audio_url": "/uploads/fake-audio.mp3", "duration_seconds": 180},
    )

    public_resp = client.get("/api/v1/public/articles/audio-test-3/audio")
    assert public_resp.status_code == 200
    assert public_resp.json()["status"] == "ready"
    assert public_resp.json()["duration_seconds"] == 180


def test_no_audio_returns_404(client):
    article_id = _published_article(client, "audio-test-4")
    resp = client.get("/api/v1/public/articles/audio-test-4/audio")
    assert resp.status_code == 404