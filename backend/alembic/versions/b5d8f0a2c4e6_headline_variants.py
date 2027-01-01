"""বিকল্প শিরোনাম (headline_variants)

Revision ID: b5d8f0a2c4e6
Revises: a4c7e9b1d3f5
Create Date: 2026-12-28 19:30:00.000000

"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "b5d8f0a2c4e6"
down_revision: Union[str, None] = "a4c7e9b1d3f5"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("articles", sa.Column("headline_variants", sa.JSON(), nullable=True))


def downgrade() -> None:
    op.drop_column("articles", "headline_variants")
