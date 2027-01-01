"""ডেস্ক ম্যানেজমেন্ট: articles.desk_id/holder_*, desk members, desk categories, SLA

Revision ID: a4c7e9b1d3f5
Revises: f3b6d8e0a2c4
Create Date: 2026-12-28 09:00:00.000000

"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "a4c7e9b1d3f5"
down_revision: Union[str, None] = "f3b6d8e0a2c4"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("editorial_desks", sa.Column("review_sla_hours", sa.Integer(), nullable=False, server_default="4"))
    op.add_column("editorial_desks", sa.Column("approve_sla_hours", sa.Integer(), nullable=False, server_default="2"))

    op.create_table(
        "editorial_desk_members",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("desk_id", sa.Integer(), sa.ForeignKey("editorial_desks.id"), nullable=False),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("role", sa.String(20), nullable=False, server_default="reporter"),
        sa.Column("created_at", sa.DateTime(), server_default=sa.func.now(), nullable=False),
        sa.UniqueConstraint("desk_id", "user_id", name="uq_desk_member"),
    )
    op.create_index("ix_editorial_desk_members_desk_id", "editorial_desk_members", ["desk_id"])
    op.create_index("ix_editorial_desk_members_user_id", "editorial_desk_members", ["user_id"])

    op.create_table(
        "editorial_desk_categories",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("desk_id", sa.Integer(), sa.ForeignKey("editorial_desks.id"), nullable=False),
        sa.Column("category_id", sa.Integer(), sa.ForeignKey("categories.id"), nullable=False, unique=True),
    )
    op.create_index("ix_editorial_desk_categories_desk_id", "editorial_desk_categories", ["desk_id"])

    op.add_column("articles", sa.Column("desk_id", sa.Integer(), sa.ForeignKey("editorial_desks.id"), nullable=True))
    op.add_column("articles", sa.Column("holder_id", sa.Integer(), sa.ForeignKey("users.id"), nullable=True))
    op.add_column("articles", sa.Column("holder_role", sa.String(20), nullable=True))
    op.add_column("articles", sa.Column("holder_since", sa.DateTime(), nullable=True))
    op.create_index("ix_articles_desk_id", "articles", ["desk_id"])
    op.create_index("ix_articles_holder_id", "articles", ["holder_id"])

    # ── ব্যাকফিল ──
    bind = op.get_bind()
    # পুরনো desk_head_id → সদস্য (head)
    bind.execute(sa.text(
        "INSERT INTO editorial_desk_members (desk_id, user_id, role) "
        "SELECT id, desk_head_id, 'head' FROM editorial_desks WHERE desk_head_id IS NOT NULL"
    ))
    # লেখার ডেস্ক = সর্বশেষ অ্যাসাইনমেন্টের ডেস্ক
    bind.execute(sa.text(
        "UPDATE articles SET desk_id = (SELECT a.desk_id FROM editorial_assignments a "
        "WHERE a.article_id = articles.id ORDER BY a.id DESC LIMIT 1) WHERE desk_id IS NULL"
    ))
    # holder: বর্তমান স্ট্যাটাস থেকে
    bind.execute(sa.text("UPDATE articles SET holder_role='author', holder_id=created_by WHERE status='draft'"))
    bind.execute(sa.text(
        "UPDATE articles SET holder_role='editor', holder_id=assigned_editor_id WHERE status IN ('in_review','fact_checking')"
    ))
    bind.execute(sa.text("UPDATE articles SET holder_role='publisher' WHERE status='approved'"))
    bind.execute(sa.text("UPDATE articles SET holder_role='system' WHERE status='scheduled'"))
    bind.execute(sa.text(
        "UPDATE articles SET holder_since = COALESCE("
        "(SELECT MAX(h.created_at) FROM article_status_history h WHERE h.article_id = articles.id), updated_at, created_at) "
        "WHERE holder_role IS NOT NULL"
    ))


def downgrade() -> None:
    op.drop_index("ix_articles_holder_id", table_name="articles")
    op.drop_index("ix_articles_desk_id", table_name="articles")
    for c in ("holder_since", "holder_role", "holder_id", "desk_id"):
        op.drop_column("articles", c)
    op.drop_table("editorial_desk_categories")
    op.drop_table("editorial_desk_members")
    op.drop_column("editorial_desks", "approve_sla_hours")
    op.drop_column("editorial_desks", "review_sla_hours")
