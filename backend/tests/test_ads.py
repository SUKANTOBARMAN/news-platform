def _auth_headers(client, email="ads-user@example.com"):
    client.post(
        "/api/v1/auth/register",
        json={"first_name": "Ads", "last_name": "User", "email": email, "password": "testpass123"},
    )
    login = client.post("/api/v1/auth/login", json={"email": email, "password": "testpass123"})
    token = login.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def test_create_zone_and_campaign(client):
    zone_resp = client.post(
        "/api/v1/admin/ads/zones", json={"zone_name": "Homepage Hero", "slug": "homepage-hero"}
    )
    assert zone_resp.status_code == 201

    campaign_resp = client.post(
        "/api/v1/admin/ads/campaigns",
        json={
            "title": "নতুন পণ্য লঞ্চ", "client_name": "ABC Corp", "ad_zone_id": zone_resp.json()["id"],
            "target_url": "https://example.com", "start_date": "2026-08-01", "end_date": "2026-09-01",
            "total_budget": 10000,
        },
    )
    assert campaign_resp.status_code == 201


def test_record_spend_within_budget(client):
    zone_id = client.post("/api/v1/admin/ads/zones", json={"zone_name": "Sidebar", "slug": "sidebar"}).json()["id"]
    campaign_id = client.post(
        "/api/v1/admin/ads/campaigns",
        json={
            "title": "স্পেন্ড টেস্ট", "client_name": "XYZ", "ad_zone_id": zone_id,
            "target_url": "https://x.com", "start_date": "2026-08-01", "end_date": "2026-09-01",
            "total_budget": 1000,
        },
    ).json()["id"]

    resp = client.post(f"/api/v1/admin/ads/campaigns/{campaign_id}/spend?amount=500")
    assert resp.status_code == 200
    assert resp.json()["spent_amount"] == 500


def test_spend_exceeds_budget_rejected(client):
    zone_id = client.post("/api/v1/admin/ads/zones", json={"zone_name": "Footer", "slug": "footer"}).json()["id"]
    campaign_id = client.post(
        "/api/v1/admin/ads/campaigns",
        json={
            "title": "বাজেট টেস্ট", "client_name": "XYZ", "ad_zone_id": zone_id,
            "target_url": "https://x.com", "start_date": "2026-08-01", "end_date": "2026-09-01",
            "total_budget": 100,
        },
    ).json()["id"]

    resp = client.post(f"/api/v1/admin/ads/campaigns/{campaign_id}/spend?amount=200")
    assert resp.status_code == 400


def test_classified_ad_post_and_public_view(client):
    headers = _auth_headers(client)

    category_resp = client.post(
        "/api/v1/admin/ads/classified-categories", json={"name": "যানবাহন", "slug": "vehicles-cls"}
    )
    assert category_resp.status_code == 201
    category_id = category_resp.json()["id"]

    ad_resp = client.post(
        "/api/v1/user/classifieds/",
        headers=headers,
        json={
            "category_id": category_id,
            "title": "টয়োটা করোলা বিক্রি হবে",
            "description": "চমৎকার অবস্থায় আছে",
            "price": 1500000,
            "contact_info": {"phone": "+8801700000000"},
        },
    )
    assert ad_resp.status_code == 201
    assert ad_resp.json()["status"] == "active"

    public_resp = client.get(f"/api/v1/public/classifieds/{ad_resp.json()['id']}")
    assert public_resp.status_code == 200
    assert public_resp.json()["views_count"] == 1


def test_my_classified_ads(client):
    headers = _auth_headers(client, email="my-ads@example.com")
    resp = client.get("/api/v1/user/classifieds/my", headers=headers)
    assert resp.status_code == 200
    assert resp.json() == []


def test_classified_categories_public_listing(client):
    client.post("/api/v1/admin/ads/classified-categories", json={"name": "চাকরি", "slug": "jobs-cls"})
    resp = client.get("/api/v1/public/classifieds/categories")
    assert any(c["slug"] == "jobs-cls" for c in resp.json())