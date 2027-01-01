"""
Module 2 — Identity & Access Management (অ্যাডমিন অংশ, সম্পূর্ণ)
Role: admin (সিস্টেম অ্যাডমিনিস্ট্রেশন — Super Admin)

নিরাপত্তা: পুরো router admin/router.py-তে users.manage দিয়ে সুরক্ষিত। রোল
তৈরি/বণ্টন/প্রত্যাহার আলাদাভাবে roles.manage চায় (privilege-escalation ঠেকাতে),
আর super_admin রোল শুধু আরেকজন super_admin-ই দিতে/তুলে নিতে পারে।

সতর্কতা — route অর্ডার গুরুত্বপূর্ণ: /roles/ ও /permissions/ (static path)
অবশ্যই /{user_id} (dynamic path)-এর *আগে* ডিফাইন করতে হবে, নাহলে FastAPI
"/roles/" রিকোয়েস্টকে ভুলভাবে user_id="roles" হিসেবে ধরার চেষ্টা করবে।
"""
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session


from app.api.crud import apply_update, get_or_404
from app.api.deps import get_db, require_permission
from app.models.user import Permission, Role, User
from app.schemas.user import (
    AssignRoleIn,
    PermissionOut,
    RoleCreate,
    RoleDetailOut,
    RolePermissionsIn,
    RoleUpdate,
    UserAdminUpdate,
    UserOut,
    UserSuspendIn,
)
from app.services.activity_log_service import log_activity

router = APIRouter()


def _is_super_admin(user: User) -> bool:
    return any(r.name == "super_admin" for r in user.roles)


# ── Roles & Permissions ম্যানেজমেন্ট (static path -- /{user_id}-এর আগে) ──


@router.get("/roles/", response_model=list[RoleDetailOut])
def list_roles(db: Session = Depends(get_db)):
    return list(db.scalars(select(Role)))


@router.post("/roles/", response_model=RoleDetailOut, status_code=status.HTTP_201_CREATED)
def create_role(
    payload: RoleCreate,
    _: User = Depends(require_permission("roles.manage")),
    db: Session = Depends(get_db),
):
    existing = db.scalar(select(Role).where(Role.name == payload.name))
    if existing:
        raise HTTPException(status_code=400, detail="এই নামে রোল আগে থেকেই আছে")

    role = Role(name=payload.name)
    db.add(role)
    db.commit()
    db.refresh(role)
    return role


@router.put("/roles/{role_id}/permissions", response_model=RoleDetailOut)
def set_role_permissions(
    role_id: int,
    payload: RolePermissionsIn,
    actor: User = Depends(require_permission("roles.manage")),
    db: Session = Depends(get_db),
):
    """
    রোলের পারমিশন সেট করে (পুরো তালিকা বদলে দেয়)। নিরাপত্তা: রোলের অধিকার বদলানো
    privilege-escalation-এর পথ (নিজের রোলে সব পারমিশন যোগ করা), তাই শুধু super_admin পারবে।
    """
    if not _is_super_admin(actor):
        raise HTTPException(status_code=403, detail="রোলের পারমিশন শুধু সুপার অ্যাডমিন বদলাতে পারে")
    role = db.scalar(select(Role).where(Role.id == role_id))
    if not role:
        raise HTTPException(status_code=404, detail="রোল পাওয়া যায়নি")
    ids = set(payload.permission_ids)
    perms = list(db.scalars(select(Permission).where(Permission.id.in_(ids)))) if ids else []
    if len(perms) != len(ids):
        raise HTTPException(status_code=400, detail="কিছু পারমিশন পাওয়া যায়নি")
    old = sorted(p.name for p in role.permissions)
    role.permissions = perms
    log_activity(
        db, actor_id=actor.id, action="role.permissions_set",
        entity_type="Role", entity_id=role.id,
        old_data={"permissions": old}, new_data={"permissions": sorted(p.name for p in perms)},
    )
    db.commit()
    db.refresh(role)
    return role


_PROTECTED_ROLES = {"super_admin"}


@router.patch("/roles/{role_id}", response_model=RoleDetailOut)
def rename_role(
    role_id: int,
    payload: RoleUpdate,
    actor: User = Depends(require_permission("roles.manage")),
    db: Session = Depends(get_db),
):
    role = get_or_404(db, Role, role_id, "রোল পাওয়া যায়নি")
    if role.name in _PROTECTED_ROLES:
        raise HTTPException(status_code=403, detail="সিস্টেম রোলের নাম বদলানো যায় না")
    if db.scalar(select(Role).where(Role.name == payload.name, Role.id != role.id)):
        raise HTTPException(status_code=400, detail="এই নামে রোল আগে থেকেই আছে")
    old = role.name
    role.name = payload.name
    log_activity(db, actor_id=actor.id, action="role.renamed", entity_type="Role",
                 entity_id=role.id, old_data={"name": old}, new_data={"name": role.name})
    db.commit()
    db.refresh(role)
    return role


@router.delete("/roles/{role_id}", status_code=204)
def delete_role(
    role_id: int,
    actor: User = Depends(require_permission("roles.manage")),
    db: Session = Depends(get_db),
):
    role = get_or_404(db, Role, role_id, "রোল পাওয়া যায়নি")
    if role.name in _PROTECTED_ROLES:
        raise HTTPException(status_code=403, detail="সিস্টেম রোল মোছা যায় না")
    if role.users:
        raise HTTPException(status_code=409, detail="এই রোল ইউজারদের দেওয়া আছে — আগে সরান")
    role.permissions = []
    log_activity(db, actor_id=actor.id, action="role.deleted", entity_type="Role",
                 entity_id=role.id, old_data={"name": role.name})
    db.flush()
    db.delete(role)
    db.commit()


@router.get("/permissions/", response_model=list[PermissionOut])
def list_permissions(db: Session = Depends(get_db)):
    return list(db.scalars(select(Permission)))


# ── User Listing ও Role Assignment (dynamic /{user_id} path) ──


@router.get("/", response_model=list[UserOut])
def list_users(skip: int = 0, limit: int = 20, db: Session = Depends(get_db)):
    return list(db.scalars(select(User).offset(skip).limit(limit)))


@router.get("/{user_id}", response_model=UserOut)
def get_user(user_id: int, db: Session = Depends(get_db)):
    user = db.scalar(select(User).where(User.id == user_id))
    if not user:
        raise HTTPException(status_code=404, detail="ইউজার পাওয়া যায়নি")
    return user


@router.post("/{user_id}/roles", response_model=UserOut)
def assign_role(
    user_id: int,
    payload: AssignRoleIn,
    actor: User = Depends(require_permission("roles.manage")),
    db: Session = Depends(get_db),
):
    user = db.scalar(select(User).where(User.id == user_id))
    if not user:
        raise HTTPException(status_code=404, detail="ইউজার পাওয়া যায়নি")

    role = db.scalar(select(Role).where(Role.id == payload.role_id))
    if not role:
        raise HTTPException(status_code=404, detail="রোল পাওয়া যায়নি")

    if role.name == "super_admin" and not _is_super_admin(actor):
        raise HTTPException(status_code=403, detail="super_admin রোল শুধু আরেকজন super_admin দিতে পারেন")

    if role not in user.roles:
        user.roles.append(role)
        log_activity(
            db, actor_id=actor.id, action="role.assigned",
            entity_type="User", entity_id=user_id, new_data={"role_id": role.id, "role_name": role.name},
        )
        db.commit()
        db.refresh(user)
    return user


@router.delete("/{user_id}/roles/{role_id}", response_model=UserOut)
def remove_role(
    user_id: int,
    role_id: int,
    actor: User = Depends(require_permission("roles.manage")),
    db: Session = Depends(get_db),
):
    user = db.scalar(select(User).where(User.id == user_id))
    if not user:
        raise HTTPException(status_code=404, detail="ইউজার পাওয়া যায়নি")
    target_role = next((r for r in user.roles if r.id == role_id), None)
    if target_role and target_role.name == "super_admin" and not _is_super_admin(actor):
        raise HTTPException(status_code=403, detail="super_admin রোল শুধু আরেকজন super_admin তুলতে পারেন")

    user.roles = [r for r in user.roles if r.id != role_id]
    log_activity(
        db, actor_id=actor.id, action="role.removed",
        entity_type="User", entity_id=user_id, old_data={"role_id": role_id},
    )
    db.commit()
    db.refresh(user)
    return user

@router.patch("/{user_id}/journalist-status", response_model=UserOut)
def toggle_journalist_status(user_id: int, db: Session = Depends(get_db)):
    user = db.scalar(select(User).where(User.id == user_id))
    if not user:
        raise HTTPException(status_code=404, detail="ইউজার পাওয়া যায়নি")
    user.is_journalist = not user.is_journalist
    db.commit()
    db.refresh(user)
    return user


# ── Phase 3: ইউজার এডিট / সাসপেন্ড / সক্রিয় / ডিলিট ──


def _guard_target(actor: User, target: User) -> None:
    if actor.id == target.id:
        raise HTTPException(status_code=400, detail="নিজের অ্যাকাউন্টে এই কাজ করা যায় না")
    if _is_super_admin(target) and not _is_super_admin(actor):
        raise HTTPException(status_code=403, detail="super_admin-এর উপর শুধু আরেকজন super_admin কাজ করতে পারেন")


@router.patch("/{user_id}", response_model=UserOut)
def update_user(
    user_id: int,
    payload: UserAdminUpdate,
    actor: User = Depends(require_permission("users.manage")),
    db: Session = Depends(get_db),
):
    user = get_or_404(db, User, user_id, "ইউজার পাওয়া যায়নি")
    if _is_super_admin(user) and not _is_super_admin(actor) and actor.id != user.id:
        raise HTTPException(status_code=403, detail="super_admin-কে শুধু আরেকজন super_admin এডিট করতে পারেন")
    if payload.phone:
        clash = db.scalar(select(User.id).where(User.phone == payload.phone, User.id != user.id))
        if clash:
            raise HTTPException(status_code=400, detail="এই ফোন নম্বর অন্য ইউজারের")
    old = {k: getattr(user, k) for k in payload.model_dump(exclude_unset=True)}
    changed = apply_update(user, payload)
    log_activity(db, actor_id=actor.id, action="user.updated", entity_type="User",
                 entity_id=user.id, old_data=old, new_data=changed)
    db.commit()
    db.refresh(user)
    return user


@router.post("/{user_id}/suspend", response_model=UserOut)
def suspend_user(
    user_id: int,
    payload: UserSuspendIn | None = None,
    actor: User = Depends(require_permission("users.manage")),
    db: Session = Depends(get_db),
):
    user = get_or_404(db, User, user_id, "ইউজার পাওয়া যায়নি")
    _guard_target(actor, user)
    user.is_active = False
    log_activity(db, actor_id=actor.id, action="user.suspended", entity_type="User",
                 entity_id=user.id, new_data={"reason": payload.reason if payload else None})
    db.commit()
    db.refresh(user)
    return user


@router.post("/{user_id}/activate", response_model=UserOut)
def activate_user(
    user_id: int,
    actor: User = Depends(require_permission("users.manage")),
    db: Session = Depends(get_db),
):
    user = get_or_404(db, User, user_id, "ইউজার পাওয়া যায়নি")
    user.is_active = True
    log_activity(db, actor_id=actor.id, action="user.activated", entity_type="User", entity_id=user.id)
    db.commit()
    db.refresh(user)
    return user


@router.delete("/{user_id}", status_code=204)
def deactivate_user(
    user_id: int,
    actor: User = Depends(require_permission("users.manage")),
    db: Session = Depends(get_db),
):
    """ইউজার মুছলে লেখা/লেনদেন নষ্ট হয়, তাই এটি আসলে নিষ্ক্রিয় করে (soft delete) এবং ডিভাইস সরায়।"""
    user = get_or_404(db, User, user_id, "ইউজার পাওয়া যায়নি")
    _guard_target(actor, user)
    user.is_active = False
    for d in list(user.devices):
        db.delete(d)
    log_activity(db, actor_id=actor.id, action="user.deactivated", entity_type="User", entity_id=user.id)
    db.commit()
