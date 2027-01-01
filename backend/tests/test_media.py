import io


def _auth_headers(client, email="uploader@example.com"):
    client.post(
        "/api/v1/auth/register",
        json={"first_name": "Up", "last_name": "Loader", "email": email, "password": "testpass123"},
    )
    login = client.post("/api/v1/auth/login", json={"email": email, "password": "testpass123"})
    token = login.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def _fake_image_file():
    # ন্যূনতম বৈধ PNG হেডার বাইট -- আসল ইমেজ প্রসেসিং (Pillow) এখনো নেই,
    # শুধু mime_type চেক পাস করার জন্য যথেষ্ট
    content = b"\x89PNG\r\n\x1a\n" + b"\x00" * 100
    return ("test.png", io.BytesIO(content), "image/png")


def test_upload_media(client):
    headers = _auth_headers(client)
    filename, file_obj, mime = _fake_image_file()

    resp = client.post(
        "/api/v1/editorial/media/upload",
        headers=headers,
        files={"file": (filename, file_obj, mime)},
        params={"alt_text": "একটা টেস্ট ছবি"},
    )
    assert resp.status_code == 201
    body = resp.json()
    assert body["original_filename"] == "test.png"
    assert body["alt_text"] == "একটা টেস্ট ছবি"
    assert body["status"] == "ready"


def test_reject_invalid_mime_type(client):
    headers = _auth_headers(client)
    resp = client.post(
        "/api/v1/editorial/media/upload",
        headers=headers,
        files={"file": ("test.txt", io.BytesIO(b"hello"), "text/plain")},
    )
    assert resp.status_code == 400


def test_get_media_by_id(client):
    headers = _auth_headers(client)
    filename, file_obj, mime = _fake_image_file()
    create_resp = client.post(
        "/api/v1/editorial/media/upload", headers=headers, files={"file": (filename, file_obj, mime)}
    )
    media_id = create_resp.json()["id"]

    resp = client.get(f"/api/v1/editorial/media/{media_id}")
    assert resp.status_code == 200
    assert resp.json()["id"] == media_id


def test_list_my_media_only(client):
    headers1 = _auth_headers(client, email="user1-media@example.com")
    headers2 = _auth_headers(client, email="user2-media@example.com")

    filename, file_obj, mime = _fake_image_file()
    client.post("/api/v1/editorial/media/upload", headers=headers1, files={"file": (filename, file_obj, mime)})

    filename2, file_obj2, mime2 = _fake_image_file()
    client.post("/api/v1/editorial/media/upload", headers=headers2, files={"file": (filename2, file_obj2, mime2)})

    resp = client.get("/api/v1/editorial/media/", headers=headers1)
    assert len(resp.json()) == 1


def test_update_media_metadata(client):
    headers = _auth_headers(client)
    filename, file_obj, mime = _fake_image_file()
    media_id = client.post(
        "/api/v1/editorial/media/upload", headers=headers, files={"file": (filename, file_obj, mime)}
    ).json()["id"]

    resp = client.patch(f"/api/v1/editorial/media/{media_id}", json={"caption": "নতুন ক্যাপশন"})
    assert resp.status_code == 200
    assert resp.json()["caption"] == "নতুন ক্যাপশন"


def test_delete_media_only_by_owner(client):
    headers1 = _auth_headers(client, email="owner-media@example.com")
    headers2 = _auth_headers(client, email="other-media@example.com")

    filename, file_obj, mime = _fake_image_file()
    media_id = client.post(
        "/api/v1/editorial/media/upload", headers=headers1, files={"file": (filename, file_obj, mime)}
    ).json()["id"]

    forbidden = client.delete(f"/api/v1/editorial/media/{media_id}", headers=headers2)
    assert forbidden.status_code == 403

    allowed = client.delete(f"/api/v1/editorial/media/{media_id}", headers=headers1)
    assert allowed.status_code == 204