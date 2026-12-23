"""add articles status scheduled_at index

Revision ID: 4c2149edf67d
Revises: 91445f746a4b
Create Date: 2026-12-22 10:29:18.045904

"""
from collections.abc import Sequence

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '4c2149edf67d'
down_revision: str | None = '91445f746a4b'
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

IDX = "ix_articles_status_scheduled_at"


def upgrade() -> None:
    insp = sa.inspect(op.get_bind())
    if IDX not in {i["name"] for i in insp.get_indexes("articles")}:
        op.create_index(IDX, "articles", ["status", "scheduled_at"])


def downgrade() -> None:
    insp = sa.inspect(op.get_bind())
    if IDX in {i["name"] for i in insp.get_indexes("articles")}:
        op.drop_index(IDX, table_name="articles")
