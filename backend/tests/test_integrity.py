def _auth_headers(client, email="integrity-user@example.com"):
    client.post(
        "/api/v1/auth/register",
        json={"first_name": "Fact", "last_name": "Checker", "email": email, "password": "testpass123"},
    )
    login = client.post("/api/v1/auth/login", json={"email": email, "password": "testpass123"})
    token = login.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def test_create_fact_check(client):
    headers = _auth_headers(client)
    resp = client.post(
        "/api/v1/editorial/integrity/fact-checks",
        headers=headers,
        json={"claim": "একটা দাবি", "rating": "false", "review_body": "যাচাই বিশ্লেষণ"},
    )
    assert resp.status_code == 201
    assert resp.json()["rating"] == "false"

    list_resp = client.get("/api/v1/editorial/integrity/fact-checks")
    assert len(list_resp.json()) >= 1


def test_add_correction_to_article(client):
    editor_headers = _auth_headers(client, email="editor-corr@example.com")
    category_id = client.post(
        "/api/v1/admin/taxonomy/categories", json={"name": "সংশোধনী", "slug": "correction-cat"}
    ).json()["id"]
    article_id = client.post(
        "/api/v1/editorial/articles/",
        headers=editor_headers,
        json={"headline": "সংশোধনযোগ্য খবর", "slug": "correction-article", "primary_category_id": category_id},
    ).json()["id"]

    resp = client.post(
        f"/api/v1/editorial/integrity/articles/{article_id}/corrections",
        headers=editor_headers,
        json={
            "editor_note": "একটা তথ্য ভুল ছিল",
            "original_text": "৫০ জন", "corrected_text": "৫০০ জন",
            "is_significant": True,
        },
    )
    assert resp.status_code == 201
    assert resp.json()["is_significant"] is True

    list_resp = client.get(f"/api/v1/editorial/integrity/articles/{article_id}/corrections")
    assert len(list_resp.json()) == 1


def test_create_event_and_ticket_tier(client):
    headers = _auth_headers(client, email="organizer@example.com")
    event_resp = client.post(
        "/api/v1/user/events/",
        headers=headers,
        json={
            "title": "মিডিয়া সামিট ২০২৬", "slug": "media-summit-2026",
            "start_time": "2026-10-01T09:00:00", "end_time": "2026-10-01T17:00:00",
        },
    )
    assert event_resp.status_code == 201
    event_id = event_resp.json()["id"]

    tier_resp = client.post(
        f"/api/v1/user/events/{event_id}/tiers",
        headers=headers,
        json={"tier_name": "General", "price": 500, "quantity_available": 2},
    )
    assert tier_resp.status_code == 201

    public_resp = client.get("/api/v1/public/events/media-summit-2026")
    assert public_resp.status_code == 200
    assert len(public_resp.json()["ticket_tiers"]) == 1


def test_buy_ticket_and_oversell_prevention(client):
    organizer_headers = _auth_headers(client, email="organizer2@example.com")
    buyer1 = _auth_headers(client, email="buyer1@example.com")
    buyer2 = _auth_headers(client, email="buyer2@example.com")
    buyer3 = _auth_headers(client, email="buyer3@example.com")

    event_id = client.post(
        "/api/v1/user/events/",
        headers=organizer_headers,
        json={
            "title": "ছোট ইভেন্ট", "slug": "small-event",
            "start_time": "2026-10-05T09:00:00", "end_time": "2026-10-05T12:00:00",
        },
    ).json()["id"]

    tier_id = client.post(
        f"/api/v1/user/events/{event_id}/tiers",
        headers=organizer_headers,
        json={"tier_name": "VIP", "price": 1000, "quantity_available": 2},
    ).json()["id"]

    r1 = client.post(
        f"/api/v1/user/events/{event_id}/buy-ticket", headers=buyer1,
        json={"ticket_tier_id": tier_id, "attendee_name": "বায়ার ১", "attendee_email": "b1@example.com"},
    )
    assert r1.status_code == 201

    r2 = client.post(
        f"/api/v1/user/events/{event_id}/buy-ticket", headers=buyer2,
        json={"ticket_tier_id": tier_id, "attendee_name": "বায়ার ২", "attendee_email": "b2@example.com"},
    )
    assert r2.status_code == 201

    r3 = client.post(
        f"/api/v1/user/events/{event_id}/buy-ticket", headers=buyer3,
        json={"ticket_tier_id": tier_id, "attendee_name": "বায়ার ৩", "attendee_email": "b3@example.com"},
    )
    assert r3.status_code == 400  # sold out