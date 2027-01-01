def test_upsert_setting_create_then_update(client):
    create_resp = client.put(
        "/api/v1/admin/settings/settings",
        json={"key": "site_name", "value": "News Platform", "is_public": True},
    )
    assert create_resp.status_code == 200
    assert create_resp.json()["value"] == "News Platform"

    update_resp = client.put(
        "/api/v1/admin/settings/settings",
        json={"key": "site_name", "value": "Updated Name", "is_public": True},
    )
    assert update_resp.status_code == 200
    assert update_resp.json()["value"] == "Updated Name"

    list_resp = client.get("/api/v1/admin/settings/settings")
    assert len(list_resp.json()) == 1  # আপডেট হয়েছে, নতুন রো তৈরি হয়নি


def test_public_settings_only_shows_public(client):
    client.put("/api/v1/admin/settings/settings", json={"key": "public_key", "value": "visible", "is_public": True})
    client.put("/api/v1/admin/settings/settings", json={"key": "secret_key", "value": "hidden", "is_public": False})

    resp = client.get("/api/v1/public/settings/")
    keys = [s["key"] for s in resp.json()]
    assert "public_key" in keys
    assert "secret_key" not in keys


def test_create_and_get_page(client):
    client.post(
        "/api/v1/admin/settings/pages",
        json={"title": "About Us", "slug": "about-us", "content": {"blocks": []}},
    )
    resp = client.get("/api/v1/public/settings/pages/about-us")
    assert resp.status_code == 200
    assert resp.json()["title"] == "About Us"


def test_duplicate_page_slug_rejected(client):
    client.post("/api/v1/admin/settings/pages", json={"title": "A", "slug": "dup-page", "content": {}})
    second = client.post("/api/v1/admin/settings/pages", json={"title": "B", "slug": "dup-page", "content": {}})
    assert second.status_code == 400


def test_menu_with_items(client):
    menu_resp = client.post(
        "/api/v1/admin/settings/menus", json={"name": "Primary Nav", "slug": "primary-nav"}
    )
    assert menu_resp.status_code == 201
    menu_id = menu_resp.json()["id"]

    client.post(
        f"/api/v1/admin/settings/menus/{menu_id}/items",
        json={"label": "হোম", "url": "/", "sort_order": 0},
    )
    client.post(
        f"/api/v1/admin/settings/menus/{menu_id}/items",
        json={"label": "খেলা", "url": "/sports", "sort_order": 1},
    )

    resp = client.get("/api/v1/public/settings/menus/primary-nav")
    assert resp.status_code == 200
    assert len(resp.json()["items"]) == 2
    assert resp.json()["items"][0]["label"] == "হোম"