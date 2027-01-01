def _auth_headers(client, email="subscriber@example.com"):
    client.post(
        "/api/v1/auth/register",
        json={"first_name": "Sub", "last_name": "Scriber", "email": email, "password": "testpass123"},
    )
    login = client.post("/api/v1/auth/login", json={"email": email, "password": "testpass123"})
    token = login.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def _create_plan(client, slug="digital-basic", price=299):
    resp = client.post(
        "/api/v1/admin/billing/plans",
        json={
            "name": "Digital Basic",
            "slug": slug,
            "price": price,
            "billing_cycle": "monthly",
            "features": ["unlimited_articles", "no_ads"],
        },
    )
    return resp.json()["id"]


def test_admin_create_plan(client):
    plan_id = _create_plan(client)
    assert plan_id is not None

    list_resp = client.get("/api/v1/admin/billing/plans")
    assert any(p["id"] == plan_id for p in list_resp.json())


def test_duplicate_plan_slug_rejected(client):
    _create_plan(client, slug="dup-plan")
    resp = client.post(
        "/api/v1/admin/billing/plans",
        json={"name": "Another", "slug": "dup-plan", "price": 100},
    )
    assert resp.status_code == 400


def test_public_plan_listing_excludes_inactive(client):
    plan_id = _create_plan(client, slug="active-plan")
    inactive_id = _create_plan(client, slug="inactive-plan")
    client.patch(f"/api/v1/admin/billing/plans/{inactive_id}/deactivate")

    resp = client.get("/api/v1/public/billing/plans")
    slugs = [p["slug"] for p in resp.json()]
    assert "active-plan" in slugs
    assert "inactive-plan" not in slugs


def test_subscribe_flow(client):
    headers = _auth_headers(client)
    plan_id = _create_plan(client, slug="subscribe-test")

    resp = client.post("/api/v1/user/billing/subscribe", headers=headers, json={"plan_id": plan_id})
    assert resp.status_code == 201
    body = resp.json()
    assert body["status"] == "active"
    assert body["plan"]["slug"] == "subscribe-test"


def test_duplicate_subscription_rejected(client):
    headers = _auth_headers(client, email="dup-sub@example.com")
    plan_id = _create_plan(client, slug="dup-sub-plan")

    client.post("/api/v1/user/billing/subscribe", headers=headers, json={"plan_id": plan_id})
    second = client.post("/api/v1/user/billing/subscribe", headers=headers, json={"plan_id": plan_id})
    assert second.status_code == 400


def test_get_my_subscription(client):
    headers = _auth_headers(client, email="get-sub@example.com")
    plan_id = _create_plan(client, slug="get-sub-plan")
    client.post("/api/v1/user/billing/subscribe", headers=headers, json={"plan_id": plan_id})

    resp = client.get("/api/v1/user/billing/subscription", headers=headers)
    assert resp.status_code == 200
    assert resp.json()["status"] == "active"


def test_no_subscription_returns_404(client):
    headers = _auth_headers(client, email="no-sub@example.com")
    resp = client.get("/api/v1/user/billing/subscription", headers=headers)
    assert resp.status_code == 404


def test_cancel_subscription(client):
    headers = _auth_headers(client, email="cancel-sub@example.com")
    plan_id = _create_plan(client, slug="cancel-sub-plan")
    client.post("/api/v1/user/billing/subscribe", headers=headers, json={"plan_id": plan_id})

    cancel_resp = client.post("/api/v1/user/billing/subscription/cancel", headers=headers)
    assert cancel_resp.status_code == 200
    assert cancel_resp.json()["status"] == "cancelled"
    assert cancel_resp.json()["cancelled_at"] is not None

    after_cancel = client.get("/api/v1/user/billing/subscription", headers=headers)
    assert after_cancel.status_code == 404


def test_transaction_created_on_subscribe(client):
    headers = _auth_headers(client, email="txn-test@example.com")
    plan_id = _create_plan(client, slug="txn-plan", price=499)
    client.post("/api/v1/user/billing/subscribe", headers=headers, json={"plan_id": plan_id})

    resp = client.get("/api/v1/user/billing/transactions", headers=headers)
    assert resp.status_code == 200
    assert len(resp.json()) == 1
    assert resp.json()[0]["amount"] == 499
    assert resp.json()[0]["status"] == "completed"