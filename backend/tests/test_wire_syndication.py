def _auth_headers(client, email="wire-editor@example.com"):
    client.post(
        "/api/v1/auth/register",
        json={"first_name": "W", "last_name": "E", "email": email, "password": "testpass123"},
    )
    login = client.post("/api/v1/auth/login", json={"email": email, "password": "testpass123"})
    token = login.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def _create_wire_source(client):
    resp = client.post(
        "/api/v1/editorial/integrity/wire-sources",
        json={"name": "BSS", "source_type": "bss"},
    )
    return resp.json()


def test_create_wire_source(client):
    source = _create_wire_source(client)
    assert source["name"] == "BSS"


def test_ingest_and_dedup(client):
    source = _create_wire_source(client)

    resp = client.post(
        f"/api/v1/editorial/integrity/wire-sources/{source['id']}/ingest",
        json={"external_id": "ext-001", "headline": "একটা খবর", "body": "বিস্তারিত"},
    )
    assert resp.status_code == 201
    assert resp.json()["status"] == "pending"

    # একই external_id দিয়ে আবার ইনজেস্ট করলে রিজেক্ট হবে
    dup_resp = client.post(
        f"/api/v1/editorial/integrity/wire-sources/{source['id']}/ingest",
        json={"external_id": "ext-001", "headline": "আবার একই খবর", "body": "..."},
    )
    assert dup_resp.status_code == 400


def test_map_wire_ingestion_to_article(client):
    headers = _auth_headers(client)
    source = _create_wire_source(client)
    ingestion = client.post(
        f"/api/v1/editorial/integrity/wire-sources/{source['id']}/ingest",
        json={"external_id": "ext-map-001", "headline": "ম্যাপ টেস্ট", "body": "..."},
    ).json()

    category_id = client.post(
        "/api/v1/admin/taxonomy/categories", json={"name": "wire-cat", "slug": "wire-cat"}
    ).json()["id"]
    article_id = client.post(
        "/api/v1/editorial/articles/",
        headers=headers,
        json={"headline": "ম্যাপ টেস্ট আর্টিকেল", "slug": "wire-mapped-article", "primary_category_id": category_id},
    ).json()["id"]

    map_resp = client.post(
        f"/api/v1/editorial/integrity/wire-ingestions/{ingestion['id']}/map",
        json={"article_id": article_id},
    )
    assert map_resp.status_code == 200
    assert map_resp.json()["status"] == "mapped"
    assert map_resp.json()["mapped_article_id"] == article_id


def test_reject_wire_ingestion(client):
    source = _create_wire_source(client)
    ingestion = client.post(
        f"/api/v1/editorial/integrity/wire-sources/{source['id']}/ingest",
        json={"external_id": "ext-reject-001", "headline": "রিজেক্ট টেস্ট", "body": "..."},
    ).json()

    resp = client.post(f"/api/v1/editorial/integrity/wire-ingestions/{ingestion['id']}/reject")
    assert resp.json()["status"] == "rejected"


def test_create_syndication_partner(client):
    resp = client.post(
        "/api/v1/editorial/integrity/syndication-partners",
        json={"partner_name": "Regional News Network", "content_delay_hours": 2, "revenue_share_percentage": 15.0},
    )
    assert resp.status_code == 201
    assert len(resp.json()["api_key"]) == 48  # secrets.token_hex(24)


def test_syndicate_and_sync_article(client):
    headers = _auth_headers(client, email="syndicate-editor@example.com")
    category_id = client.post(
        "/api/v1/admin/taxonomy/categories", json={"name": "synd-cat", "slug": "synd-cat"}
    ).json()["id"]
    article_id = client.post(
        "/api/v1/editorial/articles/",
        headers=headers,
        json={"headline": "সিন্ডিকেশন টেস্ট", "slug": "syndication-article", "primary_category_id": category_id},
    ).json()["id"]
    client.post(f"/api/v1/editorial/articles/{article_id}/publish")

    partner = client.post(
        "/api/v1/editorial/integrity/syndication-partners",
        json={"partner_name": "Test Partner"},
    ).json()

    syndicate_resp = client.post(
        f"/api/v1/editorial/integrity/articles/{article_id}/syndicate",
        params={"partner_id": partner["id"]},
    )
    assert syndicate_resp.status_code == 201
    assert syndicate_resp.json()["status"] == "scheduled"

    syndicated_id = syndicate_resp.json()["id"]
    sync_resp = client.post(f"/api/v1/editorial/integrity/syndicated/{syndicated_id}/sync")
    assert sync_resp.json()["status"] == "synced"
    assert sync_resp.json()["synced_at"] is not None

    list_resp = client.get(f"/api/v1/editorial/integrity/articles/{article_id}/syndications")
    assert len(list_resp.json()) == 1