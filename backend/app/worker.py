"""Celery ওয়ার্কার (ঐচ্ছিক)। CELERY_ENABLED=true হলে অ্যাপের ভেতরের শিডিউলার বন্ধ থাকে
আর কাজগুলো এখান থেকে চলে।

চালানো:  celery -A app.worker worker -l info
          celery -A app.worker beat -l info
"""
from celery import Celery

from app.core.config import settings

celery_app = Celery("news", broker=settings.CELERY_BROKER_URL or settings.REDIS_URL,
                    backend=None)
celery_app.conf.update(
    task_serializer="json", accept_content=["json"], timezone="UTC",
    task_ignore_result=True, task_acks_late=True,
    beat_schedule={
        "publish-due": {"task": "app.worker.publish_due", "schedule": 30.0},
        "flush-views": {"task": "app.worker.flush_views_task",
                        "schedule": float(settings.VIEW_FLUSH_SECONDS)},
        "cleanup-transcriptions": {"task": "app.worker.cleanup_transcriptions", "schedule": 3600.0},
        "purge-trash": {"task": "app.worker.purge_trash", "schedule": 86400.0},
    },
)


@celery_app.task(name="app.worker.purge_cdn")
def purge_cdn(urls: list[str]) -> int:
    from app.services import cdn

    return cdn.purge(urls)


@celery_app.task(name="app.worker.publish_due")
def publish_due() -> int:
    from app.services.scheduler import publish_due_articles

    return publish_due_articles()


@celery_app.task(name="app.worker.flush_views_task")
def flush_views_task() -> int:
    from app.db.session import SessionLocal
    from app.services.views import flush_views

    with SessionLocal() as s:
        return flush_views(s)


@celery_app.task(name="app.worker.purge_trash")
def purge_trash() -> None:
    from app.db.session import SessionLocal
    from app.services.trash import purge_expired

    with SessionLocal() as s:
        purge_expired(s)


@celery_app.task(name="app.worker.cleanup_transcriptions")
def cleanup_transcriptions() -> None:
    from app.services.transcribe import cleanup_expired

    cleanup_expired()
