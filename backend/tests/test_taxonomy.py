def test_create_top_level_category(client):
    response = client.post(
        "/api/v1/admin/taxonomy/categories",
        json={"name": "জাতীয়", "slug": "national", "locale": "bn"},
    )
    assert response.status_code == 201
    body = response.json()
    assert body["materialized_path"] == f"/{body['id']}/"
    assert body["parent_id"] is None


def test_create_subcategory_and_path(client):
    parent_resp = client.post(
        "/api/v1/admin/taxonomy/categories",
        json={"name": "খেলাধুলা", "slug": "sports", "locale": "bn"},
    )
    parent_id = parent_resp.json()["id"]
    parent_path = parent_resp.json()["materialized_path"]

    child_resp = client.post(
        "/api/v1/admin/taxonomy/categories",
        json={"name": "ক্রিকেট", "slug": "cricket", "locale": "bn", "parent_id": parent_id},
    )
    assert child_resp.status_code == 201
    child_body = child_resp.json()
    assert child_body["parent_id"] == parent_id
    assert child_body["materialized_path"] == f"{parent_path}{child_body['id']}/"


def test_duplicate_slug_rejected(client):
    client.post(
        "/api/v1/admin/taxonomy/categories",
        json={"name": "বিনোদন", "slug": "entertainment"},
    )
    second = client.post(
        "/api/v1/admin/taxonomy/categories",
        json={"name": "আরেকটা", "slug": "entertainment"},
    )
    assert second.status_code == 400


def test_public_list_categories(client):
    client.post("/api/v1/admin/taxonomy/categories", json={"name": "অর্থনীতি", "slug": "economy"})
    response = client.get("/api/v1/public/taxonomy/categories")
    assert response.status_code == 200
    assert any(c["slug"] == "economy" for c in response.json())


def test_get_category_by_slug(client):
    client.post("/api/v1/admin/taxonomy/categories", json={"name": "প্রযুক্তি", "slug": "tech"})
    response = client.get("/api/v1/public/taxonomy/categories/tech")
    assert response.status_code == 200
    assert response.json()["name"] == "প্রযুক্তি"


def test_category_subtree(client):
    parent_resp = client.post(
        "/api/v1/admin/taxonomy/categories", json={"name": "বিশ্ব", "slug": "world"}
    )
    parent_id = parent_resp.json()["id"]
    client.post(
        "/api/v1/admin/taxonomy/categories",
        json={"name": "এশিয়া", "slug": "asia", "parent_id": parent_id},
    )
    client.post(
        "/api/v1/admin/taxonomy/categories",
        json={"name": "ইউরোপ", "slug": "europe", "parent_id": parent_id},
    )

    response = client.get("/api/v1/public/taxonomy/categories/world/subtree")
    assert response.status_code == 200
    slugs = {c["slug"] for c in response.json()}
    assert slugs == {"world", "asia", "europe"}


def test_delete_category_with_children_rejected(client):
    parent_resp = client.post(
        "/api/v1/admin/taxonomy/categories", json={"name": "ধর্ম", "slug": "religion"}
    )
    parent_id = parent_resp.json()["id"]
    client.post(
        "/api/v1/admin/taxonomy/categories",
        json={"name": "ইসলাম", "slug": "islam", "parent_id": parent_id},
    )

    response = client.delete(f"/api/v1/admin/taxonomy/categories/{parent_id}")
    assert response.status_code == 400


def test_tag_create_and_list(client):
    response = client.post(
        "/api/v1/admin/taxonomy/tags", json={"name": "নির্বাচন", "slug": "election"}
    )
    assert response.status_code == 201

    list_resp = client.get("/api/v1/public/taxonomy/tags")
    assert list_resp.status_code == 200
    assert any(t["slug"] == "election" for t in list_resp.json())


def test_topic_create_and_trending_filter(client):
    client.post(
        "/api/v1/admin/taxonomy/topics",
        json={"name": "বাজেট ২০২৬", "slug": "budget-2026", "is_trending": True},
    )
    client.post(
        "/api/v1/admin/taxonomy/topics",
        json={"name": "সাধারণ টপিক", "slug": "general-topic", "is_trending": False},
    )

    all_resp = client.get("/api/v1/public/taxonomy/topics")
    assert len(all_resp.json()) == 2

    trending_resp = client.get("/api/v1/public/taxonomy/topics?trending_only=true")
    assert len(trending_resp.json()) == 1
    assert trending_resp.json()[0]["slug"] == "budget-2026"