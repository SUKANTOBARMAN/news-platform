"""
পারমিশন + রোল সিড (idempotent — বারবার চালানো নিরাপদ)।

চালানো:   python -m scripts.seed_roles
Docker:   docker compose exec backend python -m scripts.seed_roles
"""
from sqlalchemy import select

from app.core.permissions import PERMISSIONS, ROLES
from app.db.session import SessionLocal
from app.models.user import Permission, Role


def sync_roles_and_permissions(db) -> None:
    perms: dict[str, Permission] = {p.name: p for p in db.scalars(select(Permission))}
    for name in PERMISSIONS:
        if name not in perms:
            perms[name] = Permission(name=name)
            db.add(perms[name])
    db.flush()

    roles: dict[str, Role] = {r.name: r for r in db.scalars(select(Role))}
    for role_name, perm_names in ROLES.items():
        role = roles.get(role_name)
        if role is None:
            role = Role(name=role_name)
            db.add(role)
            db.flush()
        have = {p.name for p in role.permissions}
        for pn in perm_names:
            if pn not in have:
                role.permissions.append(perms[pn])
    db.commit()


def main() -> None:
    db = SessionLocal()
    try:
        sync_roles_and_permissions(db)
        print(f"OK: {len(PERMISSIONS)} permissions, {len(ROLES)} roles synced")
    finally:
        db.close()


if __name__ == "__main__":
    main()
