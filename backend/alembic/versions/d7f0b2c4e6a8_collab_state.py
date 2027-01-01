"""রিয়েল-টাইম সহ-সম্পাদনার অবস্থা (article_collab_state)

Revision ID: d7f0b2c4e6a8
Revises: c6e9a1b3d5f7
Create Date: 2026-12-29 12:00:00.000000

"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "d7f0b2c4e6a8"
down_revision: Union[str, None] = "c6e9a1b3d5f7"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "article_collab_state",
        sa.Column("article_id", sa.Integer(), sa.ForeignKey("articles.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("state", sa.LargeBinary(length=16_777_215), nullable=True),
        sa.Column("epoch", sa.String(36), nullable=True),
        sa.Column("updated_at", sa.DateTime(), nullable=True),
        sa.Column("active_until", sa.DateTime(), nullable=True),
    )


def downgrade() -> None:
    op.drop_table("article_collab_state")
