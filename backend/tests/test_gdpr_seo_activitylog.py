def _auth_headers(client, email="gdpr-user@example.com"):
    client.post(
        "/api/v1/auth/register",
        json={"first_name": "G", "last_name": "U", "email": email, "password": "testpass123"},
    )
    login = client.post("/api/v1/auth/login", json={"email": email, "password": "testpass123"})
    token = login.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def test_request_and_process_deletion(client):
    headers = _auth_headers(client)

    create_resp = client.post(
        "/api/v1/user/compliance/deletion-request", headers=headers, json={"reason": "আর ব্যবহার করি না"}
    )
    assert create_resp.status_code == 201
    request_id = create_resp.json()["id"]
    assert create_resp.json()["status"] == "pending"

    process_resp = client.post(f"/api/v1/admin/compliance/deletion-requests/{request_id}/process")
    assert process_resp.status_code == 200
    assert process_resp.json()["status"] == "completed"
    assert process_resp.json()["completed_at"] is not None


def test_duplicate_deletion_request_rejected(client):
    headers = _auth_headers(client, email="dup-deletion@example.com")
    client.post("/api/v1/user/compliance/deletion-request", headers=headers, json={})
    second = client.post("/api/v1/user/compliance/deletion-request", headers=headers, json={})
    assert second.status_code == 400


def test_data_export_flow(client):
    headers = _auth_headers(client, email="export-user@example.com")

    create_resp = client.post("/api/v1/user/compliance/data-export", headers=headers)
    assert create_resp.status_code == 201
    export_id = create_resp.json()["id"]
    assert create_resp.json()["status"] == "pending"

    generate_resp = client.post(f"/api/v1/admin/compliance/data-exports/{export_id}/generate")
    assert generate_resp.status_code == 200
    assert generate_resp.json()["status"] == "ready"
    assert generate_resp.json()["file_path"] is not None

    list_resp = client.get("/api/v1/user/compliance/data-export", headers=headers)
    assert len(list_resp.json()) == 1


def test_seo_metadata_upsert(client):
    editor_headers = _auth_headers(client, email="seo-editor@example.com")
    category_id = client.post(
        "/api/v1/admin/taxonomy/categories", json={"name": "seo-cat", "slug": "seo-cat"}
    ).json()["id"]
    article_id = client.post(
        "/api/v1/editorial/articles/",
        headers=editor_headers,
        json={"headline": "SEO টেস্ট", "slug": "seo-test-article", "primary_category_id": category_id},
    ).json()["id"]

    resp = client.put(
        f"/api/v1/editorial/articles/{article_id}/seo",
        json={"meta_title": "কাস্টম SEO টাইটেল", "meta_description": "বিবরণ"},
    )
    assert resp.status_code == 200
    assert resp.json()["meta_title"] == "কাস্টম SEO টাইটেল"

    # আবার আপডেট করলে নতুন রো না হয়ে একই রো আপডেট হওয়া উচিত
    resp2 = client.put(
        f"/api/v1/editorial/articles/{article_id}/seo",
        json={"meta_title": "বদলানো টাইটেল"},
    )
    assert resp2.json()["meta_title"] == "বদলানো টাইটেল"

    get_resp = client.get(f"/api/v1/editorial/articles/{article_id}/seo")
    assert get_resp.json()["meta_title"] == "বদলানো টাইটেল"


def test_activity_log_records_role_assignment(client):
    user_resp = client.post(
        "/api/v1/auth/register",
        json={"first_name": "Log", "last_name": "Target", "email": "log-target@example.com", "password": "testpass123"},
    )
    user_id = user_resp.json()["id"]
    role_id = client.post("/api/v1/admin/users/roles/", json={"name": "log_test_role"}).json()["id"]

    client.post(f"/api/v1/admin/users/{user_id}/roles", json={"role_id": role_id})

    logs_resp = client.get(
        "/api/v1/admin/compliance/activity-logs", params={"action": "role.assigned"}
    )
    assert logs_resp.status_code == 200
    assert any(log["entity_id"] == user_id for log in logs_resp.json())