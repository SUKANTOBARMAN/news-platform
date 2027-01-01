from datetime import datetime, timedelta, timezone

from app.models.article import Article
from app.models.taxonomy import Category
from app.models.user import User
from app.services.scheduler import publish_due_articles

def test_due_scheduled_article_gets_published(db_session):
    user = User(
        email="sched_test@example.com",
        password_hash="hashed_secret",
        first_name="Test",
        last_name="Editor",
        is_journalist=False,
    )
    cat = Category(name="টেস্ট", slug="sched-cat", materialized_path="/1/")
    db_session.add_all([user, cat])
    db_session.flush()

    now = datetime.now(timezone.utc).replace(tzinfo=None)

    due = Article(
        headline="Due News",
        slug="due-news-1",
        primary_category_id=cat.id,
        created_by=user.id,
        status="scheduled",
        scheduled_at=now - timedelta(minutes=2),
    )
    future = Article(
        headline="Future News",
        slug="future-news-1",
        primary_category_id=cat.id,
        created_by=user.id,
        status="scheduled",
        scheduled_at=now + timedelta(hours=2),
    )
    draft = Article(
        headline="Draft News",
        slug="draft-news-1",
        primary_category_id=cat.id,
        created_by=user.id,
        status="draft",
    )
    db_session.add_all([due, future, draft])
    db_session.commit()

    n = publish_due_articles(db_session)

    assert n == 1
    db_session.refresh(due)
    db_session.refresh(future)
    db_session.refresh(draft)
    assert due.status == "published" and due.published_at is not None
    assert future.status == "scheduled"
    assert draft.status == "draft"
