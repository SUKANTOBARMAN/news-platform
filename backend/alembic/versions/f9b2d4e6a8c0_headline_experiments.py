"""লাইভ A/B শিরোনাম (headline_experiments, headline_experiment_stats)

Revision ID: f9b2d4e6a8c0
Revises: e8a1c3d5f7b9
Create Date: 2026-12-30 14:00:00.000000

"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "f9b2d4e6a8c0"
down_revision: Union[str, None] = "e8a1c3d5f7b9"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "headline_experiments",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("article_id", sa.Integer(), sa.ForeignKey("articles.id", ondelete="CASCADE"), nullable=False),
        sa.Column("variants", sa.JSON(), nullable=False),
        sa.Column("status", sa.String(15), nullable=False, server_default="running"),
        sa.Column("min_impressions", sa.Integer(), nullable=False, server_default="500"),
        sa.Column("started_by", sa.Integer(), sa.ForeignKey("users.id", ondelete="SET NULL"), nullable=True),
        sa.Column("started_at", sa.DateTime(), nullable=False),
        sa.Column("ended_at", sa.DateTime(), nullable=True),
        sa.Column("winner_key", sa.String(2), nullable=True),
    )
    op.create_index("ix_headline_experiments_article_id", "headline_experiments", ["article_id"])
    op.create_index("ix_headline_experiments_status", "headline_experiments", ["status"])
    op.create_table(
        "headline_experiment_stats",
        sa.Column("experiment_id", sa.Integer(), sa.ForeignKey("headline_experiments.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("variant_key", sa.String(2), primary_key=True),
        sa.Column("impressions", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("clicks", sa.Integer(), nullable=False, server_default="0"),
    )


def downgrade() -> None:
    op.drop_table("headline_experiment_stats")
    op.drop_index("ix_headline_experiments_status", table_name="headline_experiments")
    op.drop_index("ix_headline_experiments_article_id", table_name="headline_experiments")
    op.drop_table("headline_experiments")
