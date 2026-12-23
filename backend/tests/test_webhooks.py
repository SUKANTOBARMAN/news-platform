def _create_webhook(client, event_type="article.published"):
    resp = client.post(
        "/api/v1/admin/compliance/webhooks",
        json={"name": "Slack Notifier", "target_url": "https://hooks.slack.com/xyz", "event_type": event_type},
    )
    return resp.json()


def test_create_webhook(client):
    webhook = _create_webhook(client)
    assert webhook["name"] == "Slack Notifier"
    assert len(webhook["secret_key"]) == 64  # secrets.token_hex(32) -> 64 hex chars


def test_list_webhooks(client):
    _create_webhook(client)
    resp = client.get("/api/v1/admin/compliance/webhooks")
    assert resp.status_code == 200
    assert len(resp.json()) == 1


def test_toggle_webhook(client):
    webhook = _create_webhook(client)
    resp = client.patch(f"/api/v1/admin/compliance/webhooks/{webhook['id']}/toggle")
    assert resp.json()["is_active"] is False


def test_test_webhook_creates_log(client):
    webhook = _create_webhook(client)

    resp = client.post(f"/api/v1/admin/compliance/webhooks/{webhook['id']}/test")
    assert resp.status_code == 200
    assert resp.json()["is_success"] is True
    assert resp.json()["response_status"] == 200

    logs_resp = client.get(f"/api/v1/admin/compliance/webhooks/{webhook['id']}/logs")
    assert len(logs_resp.json()) == 1


def test_test_inactive_webhook_fails(client):
    webhook = _create_webhook(client)
    client.patch(f"/api/v1/admin/compliance/webhooks/{webhook['id']}/toggle")  # নিষ্ক্রিয় করা হলো

    resp = client.post(f"/api/v1/admin/compliance/webhooks/{webhook['id']}/test")
    assert resp.status_code == 400


def test_delete_webhook(client):
    webhook = _create_webhook(client)
    resp = client.delete(f"/api/v1/admin/compliance/webhooks/{webhook['id']}")
    assert resp.status_code == 204

    list_resp = client.get("/api/v1/admin/compliance/webhooks")
    assert len(list_resp.json()) == 0