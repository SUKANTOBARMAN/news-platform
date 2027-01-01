"""সম্পাদকীয় ব্যতিক্রম অভিধান (spelling_words)

Revision ID: c6e9a1b3d5f7
Revises: b5d8f0a2c4e6
Create Date: 2026-12-29 09:00:00.000000

"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "c6e9a1b3d5f7"
down_revision: Union[str, None] = "b5d8f0a2c4e6"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "spelling_words",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("word", sa.String(100), nullable=False),
        sa.Column("created_by", sa.Integer(), sa.ForeignKey("users.id"), nullable=True),
        sa.Column("created_at", sa.DateTime(), server_default=sa.func.now(), nullable=False),
    )
    op.create_index("ix_spelling_words_word", "spelling_words", ["word"], unique=True)


def downgrade() -> None:
    op.drop_index("ix_spelling_words_word", table_name="spelling_words")
    op.drop_table("spelling_words")
