"""
Cross-cutting service — যেকোনো route থেকে ইউজার/এডিটরের একশন লগ করতে।

ব্যবহার:
    from app.services.activity_log_service import log_activity
    log_activity(db, actor_id=current_user.id, action="role.assigned",
                  entity_type="User", entity_id=user_id, new_data={"role_id": role_id})

নোট: এই ফাংশন db.add() করে কিন্তু db.commit() করে না -- caller-এর নিজের
transaction-এর অংশ হিসেবে commit হবে (একই request-এর সব পরিবর্তন atomic থাকার জন্য)।
"""
from datetime import datetime, timezone

from sqlalchemy.orm import Session

from app.models.compliance import ActivityLog


def log_activity(
    db: Session,
    actor_id: int | None,
    action: str,
    entity_type: str,
    entity_id: int,
    old_data: dict | None = None,
    new_data: dict | None = None,
) -> None:
    db.add(
        ActivityLog(
            actor_id=actor_id,
            action=action,
            entity_type=entity_type,
            entity_id=entity_id,
            old_data=old_data,
            new_data=new_data,
            created_at=datetime.now(timezone.utc).replace(tzinfo=None),
        )
    )