from sqlalchemy import select

from app.models.user import User


def _login(client, email):
    client.post(
        "/api/v1/auth/register",
        json={"first_name": "T", "last_name": "U", "email": email, "password": "testpass123"},
    )
    res = client.post("/api/v1/auth/login", json={"email": email, "password": "testpass123"})
    return {"Authorization": f"Bearer {res.json()['access_token']}"}


def _set_journalist(db_session, email, value):
    """journalist = reporter রোল (শুধু নিজের লেখা, প্রকাশের অধিকার নেই)।"""
    from app.models.user import Role

    user = db_session.scalar(select(User).where(User.email == email))
    user.is_journalist = value
    if value:
        user.roles.append(db_session.scalar(select(Role).where(Role.name == "reporter")))
    db_session.commit()


def _make_article(client, headers, slug):
    cat = client.post(
        "/api/v1/admin/taxonomy/categories", json={"name": f"c-{slug}", "slug": f"c-{slug}"}
    ).json()
    art = client.post(
        "/api/v1/editorial/articles/",
        headers=headers,
        json={"headline": "পরীক্ষা", "slug": slug, "primary_category_id": cat["id"]},
    ).json()
    client.patch(f"/api/v1/editorial/articles/{art['id']}", headers=headers,
                 json={"rich_content": {"type": "doc", "content": [{"type": "paragraph"}]}})
    return art


def test_full_review_flow_then_publish(client, db_session):
    journalist = _login(client, "wf-journalist@example.com")
    staff = _login(client, "wf-staff@example.com")
    _set_journalist(db_session, "wf-journalist@example.com", True)

    article = _make_article(client, journalist, "wf-flow-1")
    aid = article["id"]

    # journalist সরাসরি প্রকাশ করতে পারবে না
    assert client.post(f"/api/v1/editorial/articles/{aid}/publish", headers=journalist).status_code == 403

    # জমা দেওয়া
    assert client.post(f"/api/v1/editorial/articles/{aid}/submit-for-review", headers=journalist).status_code == 200

    # staff-ও approved না হওয়া পর্যন্ত প্রকাশ করতে পারবে না
    assert client.post(f"/api/v1/editorial/articles/{aid}/publish", headers=staff).status_code == 400

    # ধাপে ধাপে এগোনো
    for step in ("fact_checking", "approved"):
        res = client.post(
            f"/api/v1/editorial/articles/{aid}/transition", headers=staff, params={"new_status": step}
        )
        assert res.status_code == 200, res.text

    assert client.post(f"/api/v1/editorial/articles/{aid}/publish", headers=staff).status_code == 200

    listed = client.get("/api/v1/public/articles/").json()
    assert any(a["slug"] == "wf-flow-1" for a in listed)


def test_cannot_skip_to_published(client, db_session):
    staff = _login(client, "wf-staff2@example.com")
    article = _make_article(client, staff, "wf-skip-1")
    res = client.post(
        f"/api/v1/editorial/articles/{article['id']}/transition",
        headers=staff,
        params={"new_status": "published"},
    )
    assert res.status_code == 400