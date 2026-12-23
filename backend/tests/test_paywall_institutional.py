def _auth_headers(client, email="paywall2-user@example.com"):
    client.post(
        "/api/v1/auth/register",
        json={"first_name": "P", "last_name": "U", "email": email, "password": "testpass123"},
    )
    login = client.post("/api/v1/auth/login", json={"email": email, "password": "testpass123"})
    token = login.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def test_create_and_list_paywall_rules(client):
    resp = client.post(
        "/api/v1/admin/billing/paywall-rules",
        json={"title": "ইংরেজি কনটেন্টে বেশি ফ্রি", "condition_logic": {"locale": "en"}, "free_articles_override": 10},
    )
    assert resp.status_code == 201

    list_resp = client.get("/api/v1/admin/billing/paywall-rules")
    assert len(list_resp.json()) == 1


def test_toggle_paywall_rule(client):
    rule_id = client.post(
        "/api/v1/admin/billing/paywall-rules", json={"title": "টেস্ট রুল"}
    ).json()["id"]

    resp = client.patch(f"/api/v1/admin/billing/paywall-rules/{rule_id}/toggle")
    assert resp.json()["is_active"] is False


def test_create_institution_and_add_domain(client):
    plan_id = client.post(
        "/api/v1/admin/billing/plans",
        json={"name": "Institutional Plan", "slug": "inst-plan", "price": 0, "features": ["unlimited_articles"]},
    ).json()["id"]

    inst_resp = client.post(
        "/api/v1/admin/billing/institutions",
        json={"organization_name": "ঢাকা বিশ্ববিদ্যালয়", "plan_id": plan_id, "seats_allowed": 500},
    )
    assert inst_resp.status_code == 201
    inst_id = inst_resp.json()["id"]

    domain_resp = client.post(
        f"/api/v1/admin/billing/institutions/{inst_id}/domains", json={"domain_name": "du.ac.bd"}
    )
    assert domain_resp.status_code == 201
    assert len(domain_resp.json()["domains"]) == 1


def test_duplicate_domain_rejected(client):
    plan_id = client.post(
        "/api/v1/admin/billing/plans", json={"name": "P2", "slug": "p2-plan", "price": 0}
    ).json()["id"]
    inst1 = client.post(
        "/api/v1/admin/billing/institutions",
        json={"organization_name": "Org 1", "plan_id": plan_id},
    ).json()["id"]
    inst2 = client.post(
        "/api/v1/admin/billing/institutions",
        json={"organization_name": "Org 2", "plan_id": plan_id},
    ).json()["id"]

    client.post(f"/api/v1/admin/billing/institutions/{inst1}/domains", json={"domain_name": "dup.edu"})
    second = client.post(f"/api/v1/admin/billing/institutions/{inst2}/domains", json={"domain_name": "dup.edu"})
    assert second.status_code == 400


def test_institutional_access_grants_entitlement(client):
    headers = _auth_headers(client, email="student@nsu.edu.bd")
    plan_id = client.post(
        "/api/v1/admin/billing/plans",
        json={"name": "NSU Plan", "slug": "nsu-plan", "price": 0, "features": ["unlimited_articles"]},
    ).json()["id"]
    inst_id = client.post(
        "/api/v1/admin/billing/institutions",
        json={"organization_name": "NSU", "plan_id": plan_id},
    ).json()["id"]
    client.post(f"/api/v1/admin/billing/institutions/{inst_id}/domains", json={"domain_name": "nsu.edu.bd"})

    resp = client.post(
        "/api/v1/user/billing/institutional-access",
        headers=headers,
        json={"email": "student@nsu.edu.bd"},
    )
    assert resp.status_code == 200
    assert resp.json()["has_access"] is True
    assert resp.json()["organization_name"] == "NSU"


def test_institutional_access_no_match(client):
    headers = _auth_headers(client, email="random@unknown.com")
    resp = client.post(
        "/api/v1/user/billing/institutional-access",
        headers=headers,
        json={"email": "random@unknown.com"},
    )
    assert resp.json()["has_access"] is False


def test_subscription_events_logged(client):
    headers = _auth_headers(client, email="event-tracker@example.com")
    plan_id = client.post(
        "/api/v1/admin/billing/plans", json={"name": "Event Plan", "slug": "event-plan", "price": 100}
    ).json()["id"]

    client.post("/api/v1/user/billing/subscribe", headers=headers, json={"plan_id": plan_id})
    client.post("/api/v1/user/billing/subscription/cancel", headers=headers)

    events_resp = client.get("/api/v1/user/billing/subscription/events", headers=headers)
    assert events_resp.status_code == 200
    event_types = [e["event_type"] for e in events_resp.json()]
    assert "created" in event_types
    assert "cancelled" in event_types