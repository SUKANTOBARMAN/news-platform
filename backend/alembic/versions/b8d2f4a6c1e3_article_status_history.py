"""article status history

Revision ID: b8d2f4a6c1e3
Revises: a7c1e9d0b2f4
Create Date: 2026-12-26 10:00:00.000000

"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "b8d2f4a6c1e3"
down_revision: Union[str, None] = "a7c1e9d0b2f4"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "article_status_history",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("article_id", sa.Integer(), sa.ForeignKey("articles.id"), nullable=False),
        sa.Column("from_status", sa.String(length=20), nullable=True),
        sa.Column("to_status", sa.String(length=20), nullable=False),
        sa.Column("changed_by", sa.Integer(), sa.ForeignKey("users.id"), nullable=True),
        sa.Column("note", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(), nullable=False),
    )
    op.create_index("ix_article_status_history_article_id", "article_status_history", ["article_id"])
    op.create_index("ix_ash_article_created", "article_status_history", ["article_id", "created_at"])


def downgrade() -> None:
    op.drop_index("ix_ash_article_created", table_name="article_status_history")
    op.drop_index("ix_article_status_history_article_id", table_name="article_status_history")
    op.drop_table("article_status_history")
