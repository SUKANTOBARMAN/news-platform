"""add institution_types, restructure institutions with FK

Revision ID: 91445f746a4b
Revises: ec02fb895ebd
Create Date: 2026-12-21 14:53:53.504748

"""
from collections.abc import Sequence

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import mysql

# revision identifiers, used by Alembic.
revision: str = '91445f746a4b'
down_revision: str | None = 'ec02fb895ebd'
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table('institution_types',
    sa.Column('id', sa.Integer(), nullable=False),
    sa.Column('name', sa.String(length=150), nullable=False),
    sa.Column('slug', sa.String(length=150), nullable=False),
    sa.Column('sort_order', sa.Integer(), nullable=False),
    sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_institution_types_slug'), 'institution_types', ['slug'], unique=True)
    op.add_column('institutions', sa.Column('institution_type_id', sa.Integer(), nullable=True))
    op.create_foreign_key(None, 'institutions', 'institution_types', ['institution_type_id'], ['id'])
    op.drop_column('institutions', 'type')


def downgrade() -> None:
    op.add_column('institutions', sa.Column('type', mysql.VARCHAR(length=30), nullable=False))
    op.drop_constraint(None, 'institutions', type_='foreignkey')
    op.drop_column('institutions', 'institution_type_id')
    op.drop_index(op.f('ix_institution_types_slug'), table_name='institution_types')
    op.drop_table('institution_types')
