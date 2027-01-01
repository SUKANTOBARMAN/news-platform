from app.models.user import User


def _mk(db, **kw):
    u = User(first_name=kw.pop("first_name", "A"), last_name="B", password_hash="x", **kw)
    db.add(u)
    db.commit()
    return u


def test_user_list_survives_non_standard_emails(client, db_session):
    """admin@localhost বা .local ডোমেইনের ইমেইল থাকলেও তালিকা 500 দেবে না।"""
    _mk(db_session, email="admin@localhost")
    _mk(db_session, email="ops@company.local", first_name="C")
    _mk(db_session, email="ok@example.com", first_name="D")
    r = client.get("/api/v1/admin/users/?skip=0&limit=50")
    assert r.status_code == 200, r.text
    assert len(r.json()) >= 3
