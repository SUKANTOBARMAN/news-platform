"""
প্রথম super_admin তৈরি/প্রমোট। পাসওয়ার্ড কমান্ডলাইনে/কোডে রাখা যাবে না — env থেকে।

PowerShell:
  docker compose exec -e ADMIN_EMAIL=you@example.com -e ADMIN_PASSWORD='StrongPass#123' backend python -m scripts.create_superuser
"""
import os
import sys

from sqlalchemy import select

from app.core.security import hash_password
from app.db.session import SessionLocal
from app.models.user import Role, User
from scripts.seed_roles import sync_roles_and_permissions


def main() -> None:
    email = os.environ.get("ADMIN_EMAIL")
    password = os.environ.get("ADMIN_PASSWORD")
    if not email:
        sys.exit("ADMIN_EMAIL দিতে হবে")
    db = SessionLocal()
    try:
        sync_roles_and_permissions(db)
        role = db.scalar(select(Role).where(Role.name == "super_admin"))
        user = db.scalar(select(User).where(User.email == email))
        if user is None:
            if not password or len(password) < 10:
                sys.exit("নতুন ইউজারের জন্য ADMIN_PASSWORD (কমপক্ষে ১০ অক্ষর) দিতে হবে")
            user = User(first_name="Super", last_name="Admin", email=email,
                        password_hash=hash_password(password))
            db.add(user)
            db.flush()
        if role not in user.roles:
            user.roles.append(role)
        db.commit()
        print(f"OK: {email} এখন super_admin")
    finally:
        db.close()


if __name__ == "__main__":
    main()
