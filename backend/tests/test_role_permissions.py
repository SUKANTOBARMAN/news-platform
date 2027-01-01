from app.models.user import Permission, Role
from tests.conftest import make_user_with_roles, token_for


def test_super_admin_can_set_role_permissions(raw_client, db_session):
    admin = make_user_with_roles(db_session, "sa@example.com", ["super_admin"])
    role = db_session.query(Role).filter(Role.name == "moderator").one()
    pids = [p.id for p in db_session.query(Permission).filter(Permission.name.in_(["media.manage"])).all()]
    r = raw_client.put(f"/api/v1/admin/users/roles/{role.id}/permissions",
                       json={"permission_ids": pids}, headers=token_for(admin))
    assert r.status_code == 200, r.text
    assert [p["name"] for p in r.json()["permissions"]] == ["media.manage"]


def test_non_super_admin_cannot_set_role_permissions(raw_client, db_session):
    support = make_user_with_roles(db_session, "su@example.com", ["support"])
    role = db_session.query(Role).filter(Role.name == "moderator").one()
    r = raw_client.put(f"/api/v1/admin/users/roles/{role.id}/permissions",
                       json={"permission_ids": []}, headers=token_for(support))
    assert r.status_code in (403,)


def test_unknown_permission_id_rejected(raw_client, db_session):
    admin = make_user_with_roles(db_session, "sa2@example.com", ["super_admin"])
    role = db_session.query(Role).filter(Role.name == "moderator").one()
    r = raw_client.put(f"/api/v1/admin/users/roles/{role.id}/permissions",
                       json={"permission_ids": [999999]}, headers=token_for(admin))
    assert r.status_code == 400
