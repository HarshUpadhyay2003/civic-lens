"""add_report_consent_fields

Revision ID: 0002_consent
Revises: 0001_v0_4
Create Date: 2026-12-07 14:46:00.000000

"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa

revision: str = "0002_consent"
down_revision: Union[str, None] = "0001_v0_4"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "reports",
        sa.Column(
            "consent_notice_version",
            sa.String(length=32),
            server_default="v1.0",
            nullable=False,
        ),
    )
    op.add_column(
        "reports",
        sa.Column(
            "consent_accepted_at",
            sa.DateTime(timezone=True),
            nullable=True,
        ),
    )


def downgrade() -> None:
    op.drop_column("reports", "consent_accepted_at")
    op.drop_column("reports", "consent_notice_version")
