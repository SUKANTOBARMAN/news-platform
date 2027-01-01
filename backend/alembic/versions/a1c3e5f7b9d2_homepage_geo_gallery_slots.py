"""নতুন হোমপেজ: লোকেশন, গ্যালারি, হোম-স্লট, কলামিস্ট + articles-এ নতুন কলাম

Revision ID: a1c3e5f7b9d2
Revises: f9b2d4e6a8c0
Create Date: 2027-01-01 09:00:00.000000

"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "a1c3e5f7b9d2"
down_revision: Union[str, None] = "f9b2d4e6a8c0"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table("geo_divisions",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("name", sa.String(100), nullable=False),
        sa.Column("slug", sa.String(100), nullable=False, unique=True))
    op.create_table("geo_districts",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("division_id", sa.Integer(), sa.ForeignKey("geo_divisions.id", ondelete="CASCADE"), nullable=False),
        sa.Column("name", sa.String(100), nullable=False),
        sa.Column("slug", sa.String(100), nullable=False, unique=True))
    op.create_index("ix_geo_districts_division_id", "geo_districts", ["division_id"])
    op.create_table("geo_upazilas",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("district_id", sa.Integer(), sa.ForeignKey("geo_districts.id", ondelete="CASCADE"), nullable=False),
        sa.Column("name", sa.String(100), nullable=False),
        sa.Column("slug", sa.String(100), nullable=False),
        sa.UniqueConstraint("district_id", "slug", name="uq_upazila_district_slug"))
    op.create_index("ix_geo_upazilas_district_id", "geo_upazilas", ["district_id"])

    op.create_table("columnists",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("name", sa.String(150), nullable=False),
        sa.Column("slug", sa.String(150), nullable=False, unique=True),
        sa.Column("bio", sa.String(500), nullable=True),
        sa.Column("photo_media_id", sa.Integer(), sa.ForeignKey("media_assets.id", ondelete="SET NULL"), nullable=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="SET NULL"), nullable=True),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.text("1")),
        sa.Column("created_at", sa.DateTime(), nullable=False, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(), nullable=False, server_default=sa.func.now()))

    op.create_table("galleries",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("kind", sa.String(10), nullable=False, server_default="photo"),
        sa.Column("title", sa.String(300), nullable=False),
        sa.Column("slug", sa.String(300), nullable=False, unique=True),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("cover_media_id", sa.Integer(), sa.ForeignKey("media_assets.id", ondelete="SET NULL"), nullable=True),
        sa.Column("category_id", sa.Integer(), sa.ForeignKey("categories.id", ondelete="SET NULL"), nullable=True),
        sa.Column("status", sa.String(15), nullable=False, server_default="draft"),
        sa.Column("published_at", sa.DateTime(), nullable=True),
        sa.Column("is_featured", sa.Boolean(), nullable=False, server_default=sa.text("0")),
        sa.Column("created_by", sa.Integer(), sa.ForeignKey("users.id", ondelete="SET NULL"), nullable=True),
        sa.Column("created_at", sa.DateTime(), nullable=False, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(), nullable=False, server_default=sa.func.now()))
    op.create_index("ix_galleries_kind", "galleries", ["kind"])
    op.create_index("ix_galleries_status", "galleries", ["status"])
    op.create_table("gallery_items",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("gallery_id", sa.Integer(), sa.ForeignKey("galleries.id", ondelete="CASCADE"), nullable=False),
        sa.Column("media_id", sa.Integer(), sa.ForeignKey("media_assets.id", ondelete="SET NULL"), nullable=True),
        sa.Column("video_url", sa.String(500), nullable=True),
        sa.Column("caption", sa.String(500), nullable=True),
        sa.Column("credit", sa.String(255), nullable=True),
        sa.Column("sort_order", sa.Integer(), nullable=False, server_default="0"))
    op.create_index("ix_gallery_items_gallery_id", "gallery_items", ["gallery_id"])

    op.create_table("home_slots",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("zone", sa.String(20), nullable=False),
        sa.Column("article_id", sa.Integer(), sa.ForeignKey("articles.id", ondelete="CASCADE"), nullable=False),
        sa.Column("position", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("pinned_until", sa.DateTime(), nullable=True),
        sa.Column("created_by", sa.Integer(), sa.ForeignKey("users.id", ondelete="SET NULL"), nullable=True),
        sa.Column("created_at", sa.DateTime(), nullable=False, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(), nullable=False, server_default=sa.func.now()),
        sa.UniqueConstraint("zone", "article_id", name="uq_home_slot_zone_article"))
    op.create_index("ix_home_slots_zone", "home_slots", ["zone"])
    op.create_index("ix_home_slots_article_id", "home_slots", ["article_id"])

    for col in ("division_id", "district_id", "upazila_id", "columnist_id"):
        ref = {"division_id": "geo_divisions", "district_id": "geo_districts", "upazila_id": "geo_upazilas", "columnist_id": "columnists"}[col]
        op.add_column("articles", sa.Column(col, sa.Integer(), nullable=True))
        op.create_foreign_key(f"fk_articles_{col}", "articles", ref, [col], ["id"], ondelete="SET NULL")
        op.create_index(f"ix_articles_{col}", "articles", [col])
    op.add_column("articles", sa.Column("is_good_news", sa.Boolean(), nullable=False, server_default=sa.text("0")))

    # ৮ বিভাগ + ৬৪ জেলা বসানো (উপজেলা: scripts/import_upazilas.py বা অ্যাডমিন বাল্ক ইমপোর্ট)
    from app.services.geo_seed import DIVISIONS
    bind = op.get_bind()
    div_t = sa.table("geo_divisions", sa.column("id", sa.Integer), sa.column("name", sa.String), sa.column("slug", sa.String))
    dist_t = sa.table("geo_districts", sa.column("division_id", sa.Integer), sa.column("name", sa.String), sa.column("slug", sa.String))
    for dslug, dname, districts in DIVISIONS:
        bind.execute(div_t.insert().values(name=dname, slug=dslug))
        div_id = bind.execute(sa.text("SELECT id FROM geo_divisions WHERE slug = :s"), {"s": dslug}).scalar()
        for zslug, zname in districts:
            bind.execute(dist_t.insert().values(division_id=div_id, name=zname, slug=zslug))


def downgrade() -> None:
    op.drop_column("articles", "is_good_news")
    for col in ("columnist_id", "upazila_id", "district_id", "division_id"):
        op.drop_constraint(f"fk_articles_{col}", "articles", type_="foreignkey")
        op.drop_index(f"ix_articles_{col}", table_name="articles")
        op.drop_column("articles", col)
    op.drop_table("home_slots")
    op.drop_table("gallery_items")
    op.drop_table("galleries")
    op.drop_table("columnists")
    op.drop_table("geo_upazilas")
    op.drop_table("geo_districts")
    op.drop_table("geo_divisions")
