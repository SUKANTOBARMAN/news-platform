"""refresh tokens, auth link tokens, email verify, soft delete columns

Revision ID: d1f4b6c8e0a2
Revises: c9e3a5b7d2f6
Create Date: 2026-12-26 20:00:00.000000

"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "d1f4b6c8e0a2"
down_revision: Union[str, None] = "c9e3a5b7d2f6"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

SOFT_TABLES = ["pages", "polls", "podcasts", "events", "classified_ads"]


def upgrade() -> None:
    op.add_column("users", sa.Column("email_verified_at", sa.DateTime(), nullable=True))
    op.add_column("users", sa.Column("tokens_valid_after", sa.DateTime(), nullable=True))
    op.create_table(
        "refresh_tokens",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("family_id", sa.String(36), nullable=False),
        sa.Column("token_hash", sa.String(64), nullable=False, unique=True),
        sa.Column("device_label", sa.String(200), nullable=True),
        sa.Column("ip_address", sa.String(64), nullable=True),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.Column("last_used_at", sa.DateTime(), nullable=True),
        sa.Column("expires_at", sa.DateTime(), nullable=False),
        sa.Column("revoked_at", sa.DateTime(), nullable=True),
    )
    op.create_index("ix_refresh_tokens_user_id", "refresh_tokens", ["user_id"])
    op.create_index("ix_refresh_tokens_family_id", "refresh_tokens", ["family_id"])
    op.create_table(
        "auth_tokens",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("purpose", sa.String(30), nullable=False),
        sa.Column("token_hash", sa.String(64), nullable=False, unique=True),
        sa.Column("expires_at", sa.DateTime(), nullable=False),
        sa.Column("used_at", sa.DateTime(), nullable=True),
        sa.Column("created_at", sa.DateTime(), nullable=False),
    )
    op.create_index("ix_auth_tokens_user_id", "auth_tokens", ["user_id"])
    for t in SOFT_TABLES:
        op.add_column(t, sa.Column("deleted_at", sa.DateTime(), nullable=True))
        op.add_column(t, sa.Column("deleted_by_id", sa.Integer(), nullable=True))
        op.create_index(f"ix_{t}_deleted_at", t, ["deleted_at"])


def downgrade() -> None:
    for t in SOFT_TABLES:
        op.drop_index(f"ix_{t}_deleted_at", table_name=t)
        op.drop_column(t, "deleted_by_id")
        op.drop_column(t, "deleted_at")
    op.drop_table("auth_tokens")
    op.drop_table("refresh_tokens")
    op.drop_column("users", "tokens_valid_after")
    op.drop_column("users", "email_verified_at")
