def _auth_headers(client, email="freelancer@example.com"):
    resp = client.post(
        "/api/v1/auth/register",
        json={"first_name": "Free", "last_name": "Lancer", "email": email, "password": "testpass123"},
    )
    login = client.post("/api/v1/auth/login", json={"email": email, "password": "testpass123"})
    token = login.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}, resp.json()["id"]


def test_create_contract(client):
    headers, user_id = _auth_headers(client)
    resp = client.post(
        "/api/v1/admin/circulation/contracts",
        json={"user_id": user_id, "payment_type": "per_article", "rate_amount": 500},
    )
    assert resp.status_code == 201
    assert resp.json()["payment_type"] == "per_article"


def test_create_invoice_computes_total(client):
    headers, user_id = _auth_headers(client, email="freelancer2@example.com")

    resp = client.post(
        "/api/v1/admin/circulation/invoices",
        json={
            "user_id": user_id,
            "period_start": "2026-08-01",
            "period_end": "2026-08-31",
            "items": [
                {"description": "আর্টিকেল ১", "quantity": 1, "unit": "article", "rate": 500},
                {"description": "আর্টিকেল ২", "quantity": 1, "unit": "article", "rate": 700},
                {"description": "ছবি সম্পাদনা", "quantity": 3, "unit": "photo", "rate": 50},
            ],
        },
    )
    assert resp.status_code == 201
    body = resp.json()
    assert body["total_amount"] == 500 + 700 + 150  # 1350
    assert len(body["items"]) == 3
    assert body["items"][2]["amount"] == 150  # 3 * 50


def test_mark_invoice_paid(client):
    headers, user_id = _auth_headers(client, email="freelancer3@example.com")
    invoice_id = client.post(
        "/api/v1/admin/circulation/invoices",
        json={
            "user_id": user_id, "period_start": "2026-08-01", "period_end": "2026-08-31",
            "items": [{"description": "টেস্ট", "quantity": 1, "rate": 100}],
        },
    ).json()["id"]

    resp = client.post(f"/api/v1/admin/circulation/invoices/{invoice_id}/mark-paid")
    assert resp.status_code == 200
    assert resp.json()["status"] == "paid"


def test_invoice_number_format(client):
    headers, user_id = _auth_headers(client, email="freelancer4@example.com")
    resp = client.post(
        "/api/v1/admin/circulation/invoices",
        json={
            "user_id": user_id, "period_start": "2026-08-01", "period_end": "2026-08-31",
            "items": [{"description": "টেস্ট", "quantity": 1, "rate": 100}],
        },
    )
    assert resp.json()["invoice_number"].startswith("INV-2026-")