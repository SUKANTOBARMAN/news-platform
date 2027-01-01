def test_get_poll_by_id(client):
    poll_resp = client.post(
        "/api/v1/admin/marketing/polls",
        json={
            "question": "টেস্ট প্রশ্ন?",
            "options": [{"option_text": "হ্যাঁ"}, {"option_text": "না"}],
        },
    )
    poll_id = poll_resp.json()["id"]

    resp = client.get(f"/api/v1/public/marketing/polls/{poll_id}")
    assert resp.status_code == 200
    assert resp.json()["question"] == "টেস্ট প্রশ্ন?"
    assert len(resp.json()["options"]) == 2


def test_get_poll_not_found(client):
    resp = client.get("/api/v1/public/marketing/polls/99999")
    assert resp.status_code == 404


def test_get_article_poll(client):
    editor_headers_resp = client.post(
        "/api/v1/auth/register",
        json={"first_name": "E", "last_name": "D", "email": "poll-editor@example.com", "password": "testpass123"},
    )
    login = client.post(
        "/api/v1/auth/login", json={"email": "poll-editor@example.com", "password": "testpass123"}
    )
    headers = {"Authorization": f"Bearer {login.json()['access_token']}"}

    category_id = client.post(
        "/api/v1/admin/taxonomy/categories", json={"name": "পোল ক্যাট", "slug": "poll-cat"}
    ).json()["id"]
    article_id = client.post(
        "/api/v1/editorial/articles/",
        headers=headers,
        json={"headline": "পোল আর্টিকেল", "slug": "poll-article", "primary_category_id": category_id},
    ).json()["id"]

    client.post(
        "/api/v1/admin/marketing/polls",
        json={
            "question": "আর্টিকেল পোল?",
            "article_id": article_id,
            "options": [{"option_text": "অপশন ১"}, {"option_text": "অপশন ২"}],
        },
    )

    resp = client.get(f"/api/v1/public/marketing/articles/{article_id}/poll")
    assert resp.status_code == 200
    assert resp.json()["question"] == "আর্টিকেল পোল?"