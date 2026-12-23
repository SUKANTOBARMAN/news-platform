from tests.conftest import publish_via_workflow


def _auth_headers(client, email):
    client.post(
        "/api/v1/auth/register",
        json={"first_name": "S", "last_name": "C", "email": email, "password": "testpass123"},
    )
    login = client.post("/api/v1/auth/login", json={"email": email, "password": "testpass123"})
    return {"Authorization": f"Bearer {login.json()['access_token']}"}


def test_parent_category_includes_subcategory_articles(client):
    headers = _auth_headers(client, "subcat-editor@example.com")
    parent = client.post("/api/v1/admin/taxonomy/categories", json={"name": "খেলা", "slug": "sports-t"}).json()
    child = client.post(
        "/api/v1/admin/taxonomy/categories",
        json={"name": "ক্রিকেট", "slug": "cricket-t", "parent_id": parent["id"]},
    ).json()
    other = client.post("/api/v1/admin/taxonomy/categories", json={"name": "রাজনীতি", "slug": "politics-t"}).json()

    article = client.post(
        "/api/v1/editorial/articles/",
        headers=headers,
        json={"headline": "ক্রিকেটের খবর", "slug": "cricket-news-t", "primary_category_id": child["id"]},
    ).json()
    publish_via_workflow(client, article["id"], headers)

    for slug in ("sports-t", "cricket-t"):
        listed = client.get("/api/v1/public/articles/", params={"category_slug": slug}).json()
        assert any(a["slug"] == "cricket-news-t" for a in listed)

    unrelated = client.get("/api/v1/public/articles/", params={"category_slug": other["slug"]}).json()
    assert unrelated == []
