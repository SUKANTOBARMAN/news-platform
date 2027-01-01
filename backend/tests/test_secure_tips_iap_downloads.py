def _auth_headers(client, email="download-user@example.com"):
    client.post(
        "/api/v1/auth/register",
        json={"first_name": "D", "last_name": "U", "email": email, "password": "testpass123"},
    )
    login = client.post("/api/v1/auth/login", json={"email": email, "password": "testpass123"})
    token = login.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def test_submit_tip_returns_tracking_code(client):
    resp = client.post(
        "/api/v1/public/compliance/tips",
        json={"message": "এখানে দুর্নীতি হচ্ছে", "category": "corruption"},
    )
    assert resp.status_code == 201
    assert "anonymous_tracking_code" in resp.json()
    assert len(resp.json()["anonymous_tracking_code"]) > 20


def test_check_tip_status(client):
    submit_resp = client.post(
        "/api/v1/public/compliance/tips",
        json={"message": "টেস্ট টিপ", "category": "general"},
    )
    tracking_code = submit_resp.json()["anonymous_tracking_code"]

    status_resp = client.get(f"/api/v1/public/compliance/tips/{tracking_code}/status")
    assert status_resp.status_code == 200
    assert status_resp.json()["status"] == "new"


def test_invalid_tracking_code_404(client):
    resp = client.get("/api/v1/public/compliance/tips/invalid-code-xyz/status")
    assert resp.status_code == 404


def test_admin_list_and_update_tip(client):
    client.post(
        "/api/v1/public/compliance/tips",
        json={"message": "অ্যাডমিন টেস্ট টিপ", "category": "safety"},
    )

    list_resp = client.get("/api/v1/admin/compliance/tips")
    assert list_resp.status_code == 200
    tip_id = list_resp.json()[0]["id"]

    update_resp = client.patch(f"/api/v1/admin/compliance/tips/{tip_id}", json={"status": "investigating"})
    assert update_resp.json()["status"] == "investigating"


def test_verify_iap_and_dedup(client):
    headers = _auth_headers(client)
    plan_id = client.post(
        "/api/v1/admin/billing/plans", json={"name": "IAP Plan", "slug": "iap-plan", "price": 199}
    ).json()["id"]

    resp = client.post(
        "/api/v1/user/billing/iap/verify",
        headers=headers,
        json={"plan_id": plan_id, "platform": "ios", "original_transaction_id": "txn_12345"},
    )
    assert resp.status_code == 201
    assert resp.json()["is_verified"] is True

    dup_resp = client.post(
        "/api/v1/user/billing/iap/verify",
        headers=headers,
        json={"plan_id": plan_id, "platform": "ios", "original_transaction_id": "txn_12345"},
    )
    assert dup_resp.status_code == 400


def test_list_my_iap(client):
    headers = _auth_headers(client, email="iap-list@example.com")
    plan_id = client.post(
        "/api/v1/admin/billing/plans", json={"name": "IAP2", "slug": "iap-plan-2", "price": 99}
    ).json()["id"]
    client.post(
        "/api/v1/user/billing/iap/verify",
        headers=headers,
        json={"plan_id": plan_id, "platform": "android", "original_transaction_id": "txn_67890"},
    )

    resp = client.get("/api/v1/user/billing/iap", headers=headers)
    assert len(resp.json()) == 1


def test_register_offline_download(client):
    headers = _auth_headers(client, email="offline-user@example.com")
    category_id = client.post(
        "/api/v1/admin/taxonomy/categories", json={"name": "offline-cat", "slug": "offline-cat"}
    ).json()["id"]
    article_id = client.post(
        "/api/v1/editorial/articles/",
        headers=headers,
        json={"headline": "অফলাইন টেস্ট", "slug": "offline-article", "primary_category_id": category_id},
    ).json()["id"]
    client.post(f"/api/v1/editorial/articles/{article_id}/publish")

    resp = client.post(
        "/api/v1/user/engagement/downloads", headers=headers, json={"article_id": article_id}
    )
    assert resp.status_code == 201
    assert resp.json()["expires_at"] is not None

    list_resp = client.get("/api/v1/user/engagement/downloads", headers=headers)
    assert len(list_resp.json()) == 1


def test_offline_download_requires_target(client):
    headers = _auth_headers(client, email="offline-no-target@example.com")
    resp = client.post("/api/v1/user/engagement/downloads", headers=headers, json={})
    assert resp.status_code == 400