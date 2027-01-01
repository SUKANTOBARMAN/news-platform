"""ব্যাচ ৭: পেজ/ইনভয়েস তালিকা, বুকমার্কে আর্টিকেল তথ্য, read-all, অডিও ও কভার আপলোড।"""
import io


def _auth(client, email):
    client.post(
        "/api/v1/auth/register",
        json={"first_name": "T", "last_name": "U", "email": email, "password": "testpass123"},
    )
    token = client.post("/api/v1/auth/login", json={"email": email, "password": "testpass123"}).json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def _me(client, headers):
    return client.get("/api/v1/user/profile/me", headers=headers).json()["id"]


JPEG = ("c.jpg", io.BytesIO(b"\xff\xd8\xff\xe0fakejpeg"), "image/jpeg")


def test_list_pages(client):
    for slug in ("about-us", "terms"):
        client.post("/api/v1/admin/settings/pages", json={"title": slug, "slug": slug, "content": {"blocks": []}})
    resp = client.get("/api/v1/admin/settings/pages")
    assert resp.status_code == 200
    assert {p["slug"] for p in resp.json()} == {"about-us", "terms"}


def test_list_invoices_with_filter(client):
    headers = _auth(client, "inv-list@example.com")
    uid = _me(client, headers)
    ids = []
    for _ in range(2):
        ids.append(
            client.post(
                "/api/v1/admin/circulation/invoices",
                json={"user_id": uid, "period_start": "2026-08-01", "period_end": "2026-08-31", "items": [{"description": "x", "quantity": 1, "rate": 100}]},
            ).json()["id"]
        )
    client.post(f"/api/v1/admin/circulation/invoices/{ids[0]}/mark-paid")

    all_resp = client.get("/api/v1/admin/circulation/invoices")
    assert len(all_resp.json()) == 2
    assert all_resp.json()[0]["id"] == ids[1]  # নতুন আগে
    assert len(all_resp.json()[0]["items"]) == 1

    paid = client.get("/api/v1/admin/circulation/invoices?status_filter=paid")
    assert [i["id"] for i in paid.json()] == [ids[0]]


def test_bookmarks_include_article_info(client):
    headers = _auth(client, "bm-info@example.com")
    editor = _auth(client, "bm-editor@example.com")
    cat = client.post("/api/v1/admin/taxonomy/categories", json={"name": "ক", "slug": "bm-cat"}).json()["id"]
    art = client.post(
        "/api/v1/editorial/articles/", headers=editor,
        json={"headline": "বুকমার্ক শিরোনাম", "slug": "bm-article", "primary_category_id": cat},
    ).json()["id"]
    client.post(f"/api/v1/editorial/articles/{art}/publish")
    client.post("/api/v1/user/engagement/bookmarks", headers=headers, json={"article_id": art})

    items = client.get("/api/v1/user/engagement/bookmarks", headers=headers).json()
    assert items[0]["article"]["headline"] == "বুকমার্ক শিরোনাম"
    assert items[0]["article"]["slug"] == "bm-article"
    assert items[0]["article"]["primary_category_id"] == cat


def test_mark_all_notifications_read(client):
    headers = _auth(client, "read-all@example.com")
    uid = _me(client, headers)
    for t in ("এক", "দুই", "তিন"):
        client.post("/api/v1/admin/marketing/notifications", json={"user_id": uid, "type": "t", "title": t})

    resp = client.post("/api/v1/user/notifications/read-all", headers=headers)
    assert resp.status_code == 200
    assert resp.json() == {"updated": 3}
    assert client.get("/api/v1/user/notifications/?unread_only=true", headers=headers).json() == []
    assert client.post("/api/v1/user/notifications/read-all", headers=headers).json() == {"updated": 0}


def test_notifications_read_all_only_touches_own(client):
    a = _auth(client, "ra-a@example.com")
    b = _auth(client, "ra-b@example.com")
    client.post("/api/v1/admin/marketing/notifications", json={"user_id": _me(client, b), "type": "t", "title": "বি-র"})
    assert client.post("/api/v1/user/notifications/read-all", headers=a).json() == {"updated": 0}
    assert len(client.get("/api/v1/user/notifications/?unread_only=true", headers=b).json()) == 1


def test_podcast_cover_and_episode_audio_upload(client):
    headers = _auth(client, "pod-up@example.com")
    pid = client.post("/api/v1/editorial/multimedia/podcasts", headers=headers, json={"title": "P", "slug": "pod-up"}).json()["id"]
    eid = client.post(f"/api/v1/editorial/multimedia/podcasts/{pid}/episodes", json={"title": "E", "slug": "pod-up-e1", "episode_number": 1}).json()["id"]

    cover = client.post(f"/api/v1/editorial/multimedia/podcasts/{pid}/cover", headers=headers, files={"file": JPEG})
    assert cover.status_code == 200
    assert cover.json()["cover_image_url"].startswith("/uploads/covers/")

    audio = client.post(
        f"/api/v1/editorial/multimedia/episodes/{eid}/audio",
        files={"file": ("a.mp3", io.BytesIO(b"ID3fakeaudio"), "audio/mpeg")},
    )
    assert audio.status_code == 200
    assert audio.json()["audio_url"].endswith(".mp3")

    public = client.get("/api/v1/public/multimedia/podcasts/pod-up/episodes").json()
    assert public[0]["audio_url"] == audio.json()["audio_url"]


def test_upload_rejects_bad_type_and_empty(client):
    headers = _auth(client, "pod-bad@example.com")
    pid = client.post("/api/v1/editorial/multimedia/podcasts", headers=headers, json={"title": "P", "slug": "pod-bad"}).json()["id"]
    eid = client.post(f"/api/v1/editorial/multimedia/podcasts/{pid}/episodes", json={"title": "E", "slug": "pod-bad-e", "episode_number": 1}).json()["id"]

    bad = client.post(f"/api/v1/editorial/multimedia/episodes/{eid}/audio", files={"file": ("x.exe", io.BytesIO(b"MZ"), "application/octet-stream")})
    assert bad.status_code == 400
    empty = client.post(f"/api/v1/editorial/multimedia/podcasts/{pid}/cover", headers=headers, files={"file": ("e.jpg", io.BytesIO(b""), "image/jpeg")})
    assert empty.status_code == 400
    missing = client.post("/api/v1/editorial/multimedia/episodes/9999/audio", files={"file": ("a.mp3", io.BytesIO(b"x"), "audio/mpeg")})
    assert missing.status_code == 404


def test_event_cover_only_organizer(client):
    org = _auth(client, "ev-org@example.com")
    other = _auth(client, "ev-other@example.com")
    eid = client.post(
        "/api/v1/user/events/", headers=org,
        json={"title": "E", "slug": "ev-cover", "start_time": "2026-10-01T09:00:00", "end_time": "2026-10-01T17:00:00"},
    ).json()["id"]

    forbidden = client.post(f"/api/v1/user/events/{eid}/cover", headers=other, files={"file": JPEG})
    assert forbidden.status_code == 403

    ok = client.post(f"/api/v1/user/events/{eid}/cover", headers=org, files={"file": ("c.png", io.BytesIO(b"\x89PNG\r\n\x1a\nfake"), "image/png")})
    assert ok.status_code == 200
    assert ok.json()["cover_image_url"].endswith(".png")
    assert client.get("/api/v1/public/events/ev-cover").json()["cover_image_url"] == ok.json()["cover_image_url"]


def test_classified_cover_only_owner(client):
    owner = _auth(client, "cls-owner@example.com")
    other = _auth(client, "cls-other@example.com")
    cat = client.post("/api/v1/admin/ads/classified-categories", json={"name": "ক", "slug": "cls-cover-cat"}).json()["id"]
    ad = client.post(
        "/api/v1/user/classifieds/", headers=owner,
        json={"category_id": cat, "title": "বিক্রয়", "description": "d", "contact_info": {"phone": "017"}},
    ).json()["id"]

    assert client.post(f"/api/v1/user/classifieds/{ad}/cover", headers=other, files={"file": JPEG}).status_code == 403
    ok = client.post(f"/api/v1/user/classifieds/{ad}/cover", headers=owner, files={"file": JPEG})
    assert ok.status_code == 200 and ok.json()["cover_image_url"].startswith("/uploads/covers/")
    assert client.get(f"/api/v1/public/classifieds/{ad}").json()["cover_image_url"] == ok.json()["cover_image_url"]
