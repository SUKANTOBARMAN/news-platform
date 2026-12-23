from tests.conftest import publish_via_workflow


def _auth_headers(client, email="search-editor@example.com"):
    client.post(
        "/api/v1/auth/register",
        json={"first_name": "S", "last_name": "E", "email": email, "password": "testpass123"},
    )
    login = client.post("/api/v1/auth/login", json={"email": email, "password": "testpass123"})
    token = login.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def _published_article(client, headline, slug):
    headers = _auth_headers(client, email=f"editor-{slug}@example.com")
    category_id = client.post(
        "/api/v1/admin/taxonomy/categories", json={"name": f"cat-{slug}", "slug": f"cat-{slug}"}
    ).json()["id"]
    article_id = client.post(
        "/api/v1/editorial/articles/",
        headers=headers,
        json={"headline": headline, "slug": slug, "primary_category_id": category_id},
    ).json()["id"]
    publish_via_workflow(client, article_id, headers)
    return article_id


def test_search_finds_matching_article(client):
    _published_article(client, "বাংলাদেশ ক্রিকেট দলের নতুন অধিনায়ক", "cricket-captain")
    _published_article(client, "শিক্ষা ব্যবস্থায় পরিবর্তন", "education-reform")

    resp = client.get("/api/v1/public/search/", params={"q": "ক্রিকেট"})
    assert resp.status_code == 200
    headlines = [a["headline"] for a in resp.json()]
    assert any("ক্রিকেট" in h for h in headlines)


def test_search_empty_query_returns_empty(client):
    resp = client.get("/api/v1/public/search/", params={"q": ""})
    assert resp.status_code == 200
    assert resp.json() == []


def test_search_short_query_returns_empty(client):
    resp = client.get("/api/v1/public/search/", params={"q": "a"})
    assert resp.json() == []


def test_search_no_match_returns_empty_list(client):
    _published_article(client, "খেলাধুলার খবর", "sports-news-xyz")
    resp = client.get("/api/v1/public/search/", params={"q": "নভোযান"})
    assert resp.status_code == 200
    assert resp.json() == []


def test_search_excludes_draft_articles(client):
    headers = _auth_headers(client, email="draft-editor@example.com")
    category_id = client.post(
        "/api/v1/admin/taxonomy/categories", json={"name": "draft-cat", "slug": "draft-cat"}
    ).json()["id"]
    client.post(
        "/api/v1/editorial/articles/",
        headers=headers,
        json={"headline": "ড্রাফট আর্টিকেল বিশেষ শব্দ", "slug": "draft-special", "primary_category_id": category_id},
    )
    # পাবলিশ করা হয়নি -- তাই সার্চে আসা উচিত না

    resp = client.get("/api/v1/public/search/", params={"q": "বিশেষ"})
    assert resp.json() == []
