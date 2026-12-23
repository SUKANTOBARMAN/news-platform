def _auth_headers(client, email="reporter@example.com"):
    client.post(
        "/api/v1/auth/register",
        json={"first_name": "Rep", "last_name": "Orter", "email": email, "password": "testpass123"},
    )
    login = client.post("/api/v1/auth/login", json={"email": email, "password": "testpass123"})
    token = login.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def _desk(client, slug="national-desk"):
    resp = client.post(
        "/api/v1/editorial/newsroom/desks", json={"name": "National Desk", "slug": slug}
    )
    return resp.json()["id"]


def test_create_and_list_desks(client):
    desk_id = _desk(client)
    resp = client.get("/api/v1/editorial/newsroom/desks")
    assert any(d["id"] == desk_id for d in resp.json())


def test_duplicate_desk_slug_rejected(client):
    _desk(client, slug="dup-desk")
    resp = client.post("/api/v1/editorial/newsroom/desks", json={"name": "Another", "slug": "dup-desk"})
    assert resp.status_code == 400


def test_create_pitch(client):
    headers = _auth_headers(client)
    desk_id = _desk(client, slug="pitch-desk")

    resp = client.post(
        "/api/v1/editorial/newsroom/pitches",
        headers=headers,
        json={"desk_id": desk_id, "headline_draft": "একটা বড় খবর", "pitch_text": "কারণ..."},
    )
    assert resp.status_code == 201
    assert resp.json()["status"] == "pending"


def test_review_pitch_approve(client):
    headers = _auth_headers(client, email="reporter2@example.com")
    editor_headers = _auth_headers(client, email="editor-review@example.com")
    desk_id = _desk(client, slug="review-desk")

    pitch_id = client.post(
        "/api/v1/editorial/newsroom/pitches",
        headers=headers,
        json={"desk_id": desk_id, "headline_draft": "টেস্ট পিচ", "pitch_text": "বিস্তারিত"},
    ).json()["id"]

    review_resp = client.post(
        f"/api/v1/editorial/newsroom/pitches/{pitch_id}/review",
        headers=editor_headers,
        json={"status": "approved", "feedback": "ভালো আইডিয়া"},
    )
    assert review_resp.status_code == 200
    assert review_resp.json()["status"] == "approved"
    assert review_resp.json()["feedback"] == "ভালো আইডিয়া"


def test_cannot_review_pitch_twice(client):
    headers = _auth_headers(client, email="reporter3@example.com")
    editor_headers = _auth_headers(client, email="editor-twice@example.com")
    desk_id = _desk(client, slug="twice-desk")

    pitch_id = client.post(
        "/api/v1/editorial/newsroom/pitches",
        headers=headers,
        json={"desk_id": desk_id, "headline_draft": "টেস্ট", "pitch_text": "টেস্ট"},
    ).json()["id"]

    client.post(
        f"/api/v1/editorial/newsroom/pitches/{pitch_id}/review",
        headers=editor_headers,
        json={"status": "approved"},
    )
    second = client.post(
        f"/api/v1/editorial/newsroom/pitches/{pitch_id}/review",
        headers=editor_headers,
        json={"status": "rejected"},
    )
    assert second.status_code == 400

def test_create_assignment_and_complete(client):
    editor_headers = _auth_headers(client, email="editor-assign@example.com")
    reporter_headers = _auth_headers(client, email="reporter-assignee@example.com")
    reporter_id = client.get("/api/v1/user/profile/me", headers=reporter_headers).json()["id"]
    desk_id = _desk(client, slug="assign-desk")

    create_resp = client.post(
        "/api/v1/editorial/newsroom/assignments",
        headers=editor_headers,
        json={
            "desk_id": desk_id,
            "assigned_to": reporter_id,
            "story_brief": "এই বিষয়ে রিপোর্ট করো",
            "deadline": "2026-09-01T18:00:00",
            "priority": "high",
        },
    )
    assert create_resp.status_code == 201
    assignment_id = create_resp.json()["id"]
    assert create_resp.json()["status"] == "active"

    my_assignments = client.get("/api/v1/editorial/newsroom/assignments/my", headers=reporter_headers)
    assert len(my_assignments.json()) == 1

    complete_resp = client.post(f"/api/v1/editorial/newsroom/assignments/{assignment_id}/complete")
    assert complete_resp.status_code == 200
    assert complete_resp.json()["status"] == "completed"
    assert complete_resp.json()["completed_at"] is not None


def test_assignment_from_pitch_updates_pitch_status(client):
    reporter_headers = _auth_headers(client, email="reporter4@example.com")
    editor_headers = _auth_headers(client, email="editor-pitch-assign@example.com")
    reporter_id = client.get("/api/v1/user/profile/me", headers=reporter_headers).json()["id"]
    desk_id = _desk(client, slug="pitch-assign-desk")

    pitch_id = client.post(
        "/api/v1/editorial/newsroom/pitches",
        headers=reporter_headers,
        json={"desk_id": desk_id, "headline_draft": "পিচ থেকে অ্যাসাইনমেন্ট", "pitch_text": "..."},
    ).json()["id"]

    client.post(
        "/api/v1/editorial/newsroom/assignments",
        headers=editor_headers,
        json={
            "desk_id": desk_id,
            "assigned_to": reporter_id,
            "story_brief": "পিচ অনুযায়ী লেখো",
            "deadline": "2026-09-01T18:00:00",
            "pitch_id": pitch_id,
        },
    )

    pitches = client.get("/api/v1/editorial/newsroom/pitches").json()
    updated_pitch = next(p for p in pitches if p["id"] == pitch_id)
    assert updated_pitch["status"] == "assigned"