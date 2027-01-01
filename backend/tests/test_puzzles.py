def _auth_headers(client, email="quiz-taker@example.com"):
    client.post(
        "/api/v1/auth/register",
        json={"first_name": "Quiz", "last_name": "Taker", "email": email, "password": "testpass123"},
    )
    login = client.post("/api/v1/auth/login", json={"email": email, "password": "testpass123"})
    token = login.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def _create_quiz(client):
    resp = client.post(
        "/api/v1/admin/engagement/puzzles",
        json={
            "title": "বাংলাদেশ কুইজ",
            "slug": "bangladesh-quiz",
            "questions": [
                {"question": "বাংলাদেশের রাজধানী কী?", "options": ["চট্টগ্রাম", "ঢাকা", "খুলনা"], "correct_index": 1},
                {"question": "১+১=?", "options": ["১", "২", "৩"], "correct_index": 1},
            ],
        },
    )
    return resp.json()


def test_create_quiz(client):
    quiz = _create_quiz(client)
    assert quiz["title"] == "বাংলাদেশ কুইজ"


def test_public_quiz_hides_correct_answer(client):
    _create_quiz(client)
    resp = client.get("/api/v1/public/engagement/puzzles/bangladesh-quiz")
    assert resp.status_code == 200
    body = resp.json()
    assert "correct_index" not in body["questions"][0]
    assert body["questions"][0]["options"] == ["চট্টগ্রাম", "ঢাকা", "খুলনা"]


def test_submit_correct_answers_gives_full_score(client):
    quiz = _create_quiz(client)
    headers = _auth_headers(client)

    resp = client.post(
        f"/api/v1/user/engagement/puzzles/{quiz['id']}/submit",
        headers=headers,
        json={"answers": [1, 1]},
    )
    assert resp.status_code == 200
    assert resp.json()["score"] == 100
    assert resp.json()["is_completed"] is True


def test_submit_partial_correct_answers(client):
    quiz = _create_quiz(client)
    headers = _auth_headers(client, email="partial-taker@example.com")

    resp = client.post(
        f"/api/v1/user/engagement/puzzles/{quiz['id']}/submit",
        headers=headers,
        json={"answers": [0, 1]},  # প্রথমটা ভুল, দ্বিতীয়টা ঠিক
    )
    assert resp.json()["score"] == 50


def test_resubmit_updates_score(client):
    quiz = _create_quiz(client)
    headers = _auth_headers(client, email="resubmit-taker@example.com")

    client.post(
        f"/api/v1/user/engagement/puzzles/{quiz['id']}/submit",
        headers=headers,
        json={"answers": [0, 0]},
    )
    second = client.post(
        f"/api/v1/user/engagement/puzzles/{quiz['id']}/submit",
        headers=headers,
        json={"answers": [1, 1]},
    )
    assert second.json()["score"] == 100

    sessions = client.get("/api/v1/user/engagement/puzzles/my-sessions", headers=headers)
    assert len(sessions.json()) == 1  # নতুন সেশন তৈরি না হয়ে আপডেট হয়েছে


def test_duplicate_quiz_slug_rejected(client):
    _create_quiz(client)
    second = client.post(
        "/api/v1/admin/engagement/puzzles",
        json={
            "title": "Another",
            "slug": "bangladesh-quiz",
            "questions": [{"question": "?", "options": ["a", "b"], "correct_index": 0}],
        },
    )
    assert second.status_code == 400