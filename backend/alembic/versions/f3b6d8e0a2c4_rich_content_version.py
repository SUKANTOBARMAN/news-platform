"""articles.rich_content_version (optimistic concurrency)

Revision ID: f3b6d8e0a2c4
Revises: e2a5c7d9f1b3
Create Date: 2026-12-27 16:30:00.000000

"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "f3b6d8e0a2c4"
down_revision: Union[str, None] = "e2a5c7d9f1b3"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("articles", sa.Column("rich_content_version", sa.Integer(), nullable=False, server_default="0"))


def downgrade() -> None:
    op.drop_column("articles", "rich_content_version")
