"""
Pytest fixture -- প্রতিটা টেস্টের জন্য আলাদা in-memory SQLite DB ও FastAPI
TestClient তৈরি করে (প্রোডাকশন MySQL-এর বদলে, টেস্ট দ্রুত ও isolated রাখতে)।
"""
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.api.deps import get_db
from app.db.base import Base
from app.main import app

TEST_DATABASE_URL = "sqlite:///:memory:"


@pytest.fixture()
def db_session():
    engine = create_engine(
        TEST_DATABASE_URL,
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(bind=engine)
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    session = TestingSessionLocal()
    try:
        yield session
    finally:
        session.close()
        Base.metadata.drop_all(bind=engine)


@pytest.fixture()
def client(db_session):
    def override_get_db():
        try:
            yield db_session
        finally:
            pass

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()


def publish_via_workflow(client, article_id: int, headers: dict):
    """সঠিক ওয়ার্কফ্লো ক্রম (in_review -> approved -> publish) চালিয়ে আর্টিকেল পাবলিশ করে।"""
    for to in ("in_review", "approved"):
        r = client.post(
            f"/api/v1/editorial/articles/{article_id}/transition",
            params={"new_status": to},
            headers=headers,
        )
        assert r.status_code == 200, r.text
    r = client.post(
        f"/api/v1/editorial/articles/{article_id}/publish",
        headers=headers,
    )
    assert r.status_code == 200, r.text
    return r

