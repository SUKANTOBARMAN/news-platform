"""users.is_active, article featured image fields, media variants, slug redirects

Revision ID: c9e3a5b7d2f6
Revises: b8d2f4a6c1e3
Create Date: 2026-12-26 12:00:00.000000

"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "c9e3a5b7d2f6"
down_revision: Union[str, None] = "b8d2f4a6c1e3"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("users", sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.text("1")))
    op.add_column("articles", sa.Column("featured_image_id", sa.Integer(), nullable=True))
    op.add_column("articles", sa.Column("featured_image_caption", sa.String(length=500), nullable=True))
    op.add_column("articles", sa.Column("featured_image_credit", sa.String(length=255), nullable=True))
    op.create_foreign_key("fk_articles_featured_image", "articles", "media_assets", ["featured_image_id"], ["id"])
    op.create_index("ix_articles_featured_image_id", "articles", ["featured_image_id"])
    op.add_column("media_assets", sa.Column("variants", sa.JSON(), nullable=True))
    op.create_table(
        "slug_redirects",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("old_slug", sa.String(length=500), nullable=False),
        sa.Column("article_id", sa.Integer(), sa.ForeignKey("articles.id"), nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=False),
    )
    op.create_index("ix_slug_redirects_old_slug", "slug_redirects", ["old_slug"], unique=True)
    op.create_index("ix_slug_redirects_article_id", "slug_redirects", ["article_id"])


def downgrade() -> None:
    op.drop_index("ix_slug_redirects_article_id", table_name="slug_redirects")
    op.drop_index("ix_slug_redirects_old_slug", table_name="slug_redirects")
    op.drop_table("slug_redirects")
    op.drop_column("media_assets", "variants")
    op.drop_index("ix_articles_featured_image_id", table_name="articles")
    op.drop_constraint("fk_articles_featured_image", "articles", type_="foreignkey")
    op.drop_column("articles", "featured_image_credit")
    op.drop_column("articles", "featured_image_caption")
    op.drop_column("articles", "featured_image_id")
    op.drop_column("users", "is_active")
