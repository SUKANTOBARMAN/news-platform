"""
Pytest fixture -- প্রতিটা টেস্টের জন্য আলাদা in-memory SQLite DB ও FastAPI
TestClient তৈরি করে (প্রোডাকশন MySQL-এর বদলে, টেস্ট দ্রুত ও isolated রাখতে)।
"""
import os

os.environ.setdefault("RATE_LIMIT_ENABLED", "false")  # টেস্টে বন্ধ; রেট-লিমিটের নিজস্ব টেস্টে চালু করা হয়

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.api.deps import get_db
from app.core.security import create_access_token, hash_password
from app.db.base import Base
from app.main import app
from app.models.user import Role, User
from scripts.seed_roles import sync_roles_and_permissions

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


PRIVILEGED_PREFIXES = ("/api/v1/admin/", "/api/v1/editorial/")


def make_user_with_roles(db, email: str, role_names: list[str], is_journalist: bool = False) -> User:
    """টেস্টে নির্দিষ্ট রোলসহ ইউজার বানায় (রোল/পারমিশন সিড করে নেয়)।"""
    sync_roles_and_permissions(db)
    user = User(
        first_name="Test", last_name=email.split("@")[0], email=email,
        password_hash=hash_password("testpass123"), is_journalist=is_journalist,
    )
    db.add(user)
    db.flush()
    for name in role_names:
        user.roles.append(db.query(Role).filter(Role.name == name).one())
    db.commit()
    return user


def token_for(user: User) -> dict:
    return {"Authorization": f"Bearer {create_access_token(subject=str(user.id))}"}


class StaffTestClient(TestClient):
    """
    লিগ্যাসি টেস্টগুলো admin/editorial এন্ডপয়েন্ট বিনা-টোকেনে বা রোল-ছাড়া ইউজারে কল করত।
    এখন সেগুলো সুরক্ষিত, তাই এই ক্লায়েন্ট শুধু /admin ও /editorial পাথে:
      • টোকেন না থাকলে একজন super_admin-এর টোকেন বসায়;
      • টোকেন থাকলে (ইউজারের পরিচয় অক্ষুণ্ণ রেখে) রোল-ছাড়া ইউজারকে super_admin বানিয়ে দেয়।
    অথরাইজেশন নিজেই টেস্ট করতে `raw_client` ফিক্সচার (এই কৌশল ছাড়া) ব্যবহার করো।
    """

    _staff_headers: dict | None = None
    _db = None

    def _grant_if_roleless(self, auth_header: str) -> None:
        from app.core.security import decode_access_token

        try:
            user_id = int(decode_access_token(auth_header.split(" ", 1)[1])["sub"])
        except Exception:
            return
        user = self._db.get(User, user_id)
        if user is not None and not user.roles:
            user.roles.append(self._db.query(Role).filter(Role.name == "super_admin").one())
            self._db.commit()

    def request(self, method, url, **kwargs):  # type: ignore[override]
        if str(url).startswith(PRIVILEGED_PREFIXES) and self._staff_headers:
            headers = dict(kwargs.get("headers") or {})
            if headers.get("Authorization"):
                self._grant_if_roleless(headers["Authorization"])
            else:
                headers["Authorization"] = self._staff_headers["Authorization"]
            kwargs["headers"] = headers
        return super().request(method, url, **kwargs)


def _install_db_override(db_session):
    def override_get_db():
        try:
            yield db_session
        finally:
            pass

    app.dependency_overrides[get_db] = override_get_db


@pytest.fixture()
def raw_client(db_session):
    """কোনো অটো-টোকেন ছাড়া আসল আচরণ — অথরাইজেশন টেস্টের জন্য।"""
    _install_db_override(db_session)
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()


@pytest.fixture()
def client(db_session):
    _install_db_override(db_session)
    root = make_user_with_roles(db_session, "root-test@example.com", ["super_admin"])
    with StaffTestClient(app) as c:
        c._staff_headers = token_for(root)
        c._db = db_session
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



@pytest.fixture(autouse=True)
def _fresh_cache():
    """প্রতি টেস্টে নতুন, খালি ক্যাশ — আগের টেস্টের ডেটা (একই id) যেন না মেশে।"""
    from app.core import cache

    cache.set_backend(cache.MemoryBackend())
    yield
    cache.set_backend(None)
