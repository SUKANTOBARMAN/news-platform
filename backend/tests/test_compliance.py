def _auth_headers(client, email="compliance-user@example.com"):
    client.post(
        "/api/v1/auth/register",
        json={"first_name": "Comp", "last_name": "User", "email": email, "password": "testpass123"},
    )
    login = client.post("/api/v1/auth/login", json={"email": email, "password": "testpass123"})
    token = login.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def test_record_consent(client):
    headers = _auth_headers(client)
    resp = client.post(
        "/api/v1/user/compliance/consents",
        headers=headers,
        json={"consent_type": "cookies_analytics", "is_granted": True},
    )
    assert resp.status_code == 201
    assert resp.json()["consent_type"] == "cookies_analytics"


def test_list_my_consents(client):
    headers = _auth_headers(client, email="consent-list@example.com")
    client.post(
        "/api/v1/user/compliance/consents", headers=headers,
        json={"consent_type": "newsletter_email", "is_granted": True},
    )
    client.post(
        "/api/v1/user/compliance/consents", headers=headers,
        json={"consent_type": "cookies_marketing", "is_granted": False},
    )
    resp = client.get("/api/v1/user/compliance/consents", headers=headers)
    assert len(resp.json()) == 2


def test_create_ticket_and_reply(client):
    headers = _auth_headers(client, email="ticket-user@example.com")

    ticket_resp = client.post(
        "/api/v1/user/compliance/tickets",
        headers=headers,
        json={"subject": "লগইন সমস্যা", "issue_type": "technical"},
    )
    assert ticket_resp.status_code == 201
    assert ticket_resp.json()["ticket_number"].startswith("SUP-")
    ticket_id = ticket_resp.json()["id"]

    reply_resp = client.post(
        f"/api/v1/user/compliance/tickets/{ticket_id}/replies",
        headers=headers,
        json={"message": "আরও তথ্য দিচ্ছি"},
    )
    assert reply_resp.status_code == 201
    assert reply_resp.json()["is_internal_note"] is False


def test_admin_reply_with_internal_note(client):
    headers = _auth_headers(client, email="ticket-user2@example.com")
    admin_headers = _auth_headers(client, email="support-agent@example.com")

    ticket_id = client.post(
        "/api/v1/user/compliance/tickets",
        headers=headers,
        json={"subject": "বিলিং প্রশ্ন", "issue_type": "billing"},
    ).json()["id"]

    admin_reply = client.post(
        f"/api/v1/admin/compliance/tickets/{ticket_id}/reply",
        headers=admin_headers,
        json={"message": "ইন্টারনাল নোট: VIP কাস্টমার", "is_internal_note": True},
    )
    assert admin_reply.status_code == 201
    assert admin_reply.json()["is_internal_note"] is True

    # টিকেট status auto-update হয়ে গেছে
    my_tickets = client.get("/api/v1/user/compliance/tickets", headers=headers).json()
    assert my_tickets[0]["status"] == "in_progress"


def test_resolve_ticket(client):
    headers = _auth_headers(client, email="ticket-user3@example.com")
    ticket_id = client.post(
        "/api/v1/user/compliance/tickets",
        headers=headers,
        json={"subject": "টেস্ট", "issue_type": "other"},
    ).json()["id"]

    resp = client.post(f"/api/v1/admin/compliance/tickets/{ticket_id}/resolve")
    assert resp.status_code == 200
    assert resp.json()["status"] == "resolved"


def test_cannot_reply_to_others_ticket(client):
    headers1 = _auth_headers(client, email="owner-ticket@example.com")
    headers2 = _auth_headers(client, email="other-ticket@example.com")

    ticket_id = client.post(
        "/api/v1/user/compliance/tickets",
        headers=headers1,
        json={"subject": "প্রাইভেট", "issue_type": "account"},
    ).json()["id"]

    resp = client.post(
        f"/api/v1/user/compliance/tickets/{ticket_id}/replies",
        headers=headers2,
        json={"message": "আমি অন্যের টিকেটে লিখছি"},
    )
    assert resp.status_code == 403