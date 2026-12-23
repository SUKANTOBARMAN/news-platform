def test_create_and_list_flags(client):
    resp = client.post(
        "/api/v1/admin/experiments/flags",
        json={"name": "new_comment_ui", "is_enabled": True, "rollout_percentage": 50},
    )
    assert resp.status_code == 201

    list_resp = client.get("/api/v1/admin/experiments/flags")
    assert any(f["name"] == "new_comment_ui" for f in list_resp.json())


def test_duplicate_flag_rejected(client):
    client.post("/api/v1/admin/experiments/flags", json={"name": "dup_flag"})
    second = client.post("/api/v1/admin/experiments/flags", json={"name": "dup_flag"})
    assert second.status_code == 400


def test_public_only_shows_enabled(client):
    client.post("/api/v1/admin/experiments/flags", json={"name": "enabled_flag", "is_enabled": True})
    client.post("/api/v1/admin/experiments/flags", json={"name": "disabled_flag", "is_enabled": False})

    resp = client.get("/api/v1/public/feature-flags/")
    names = [f["name"] for f in resp.json()]
    assert "enabled_flag" in names
    assert "disabled_flag" not in names


def test_update_flag(client):
    flag_id = client.post("/api/v1/admin/experiments/flags", json={"name": "toggle_me"}).json()["id"]
    resp = client.patch(f"/api/v1/admin/experiments/flags/{flag_id}", json={"is_enabled": True})
    assert resp.status_code == 200
    assert resp.json()["is_enabled"] is True