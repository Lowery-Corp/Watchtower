"""Persist monitoring resources and API-key digests; seed default monitors.

Revision ID: 2c71e5a12c03
Revises: fa71fa6e66ff
"""

import json
from pathlib import Path
from uuid import UUID

from alembic import op
import sqlalchemy as sa


revision = "2c71e5a12c03"
down_revision = "fa71fa6e66ff"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "projects",
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("name", sa.Text(), nullable=False),
        sa.Column("description", sa.Text()),
        sa.PrimaryKeyConstraint("user_id", "id"),
        schema="app",
    )
    op.create_table(
        "environments",
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column("project_id", sa.Uuid(), nullable=False),
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("name", sa.Text(), nullable=False),
        sa.Column("description", sa.Text()),
        sa.PrimaryKeyConstraint("user_id", "project_id", "id"),
        sa.ForeignKeyConstraint(
            ["user_id", "project_id"], ["app.projects.user_id", "app.projects.id"], ondelete="CASCADE"
        ),
        schema="app",
    )
    op.create_table(
        "monitors",
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column("project_id", sa.Uuid(), nullable=False),
        sa.Column("environment_id", sa.Uuid(), nullable=False),
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("name", sa.Text(), nullable=False),
        sa.Column("description", sa.Text()),
        sa.Column("tag", sa.Text(), nullable=False),
        sa.Column("url", sa.Text(), nullable=False),
        sa.Column("status", sa.Boolean()),
        sa.PrimaryKeyConstraint("user_id", "project_id", "environment_id", "id"),
        sa.ForeignKeyConstraint(
            ["user_id", "project_id", "environment_id"],
            ["app.environments.user_id", "app.environments.project_id", "app.environments.id"],
            ondelete="CASCADE",
        ),
        schema="app",
    )
    op.create_table(
        "status_checks",
        sa.Column("id", sa.BigInteger(), autoincrement=True, nullable=False),
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column("project_id", sa.Uuid(), nullable=False),
        sa.Column("environment_id", sa.Uuid(), nullable=False),
        sa.Column("monitor_id", sa.Uuid(), nullable=False),
        sa.Column("status", sa.Boolean(), nullable=False),
        sa.Column("checked_at", sa.DateTime(timezone=True), nullable=False),
        sa.PrimaryKeyConstraint("id"),
        sa.ForeignKeyConstraint(
            ["user_id", "project_id", "environment_id", "monitor_id"],
            ["app.monitors.user_id", "app.monitors.project_id", "app.monitors.environment_id", "app.monitors.id"],
            ondelete="CASCADE",
        ),
        schema="app",
    )
    op.create_index(
        "ix_status_checks_monitor", "status_checks",
        ["user_id", "project_id", "environment_id", "monitor_id", "checked_at"], schema="app",
    )
    op.create_table(
        "api_keys",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column("name", sa.Text(), nullable=False),
        sa.Column("key_prefix", sa.Text(), nullable=False),
        sa.Column("key_digest", sa.LargeBinary(32), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("expires_at", sa.DateTime(timezone=True)),
        sa.Column("last_used_at", sa.DateTime(timezone=True)),
        sa.Column("revoked_at", sa.DateTime(timezone=True)),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("key_digest"),
        schema="app",
    )
    op.create_index("ix_api_keys_user_created", "api_keys", ["user_id", "created_at"], schema="app")

    defaults = json.loads(Path(__file__).with_name("default_monitoring_data.json").read_text())
    projects, environments, monitors = [], [], []
    for project in defaults:
        user_id, project_id = UUID(project["user_id"]), UUID(project["id"])
        projects.append({
            "user_id": user_id, "id": project_id, "name": project["name"],
            "description": project["description"],
        })
        for environment in project["environments"]:
            environment_id = UUID(environment["id"])
            environments.append({
                "user_id": user_id, "project_id": project_id, "id": environment_id,
                "name": environment["name"], "description": environment["description"],
            })
            for monitor in environment["monitors"]:
                monitors.append({
                    "user_id": user_id, "project_id": project_id, "environment_id": environment_id,
                    "id": UUID(monitor["id"]), "name": monitor["name"],
                    "description": monitor["description"], "tag": monitor["tag"],
                    "url": monitor["url"], "status": None,
                })

    project_table = sa.table("projects", sa.column("user_id", sa.Uuid()), sa.column("id", sa.Uuid()),
                             sa.column("name", sa.Text()), sa.column("description", sa.Text()), schema="app")
    environment_table = sa.table(
        "environments", sa.column("user_id", sa.Uuid()), sa.column("project_id", sa.Uuid()),
        sa.column("id", sa.Uuid()), sa.column("name", sa.Text()), sa.column("description", sa.Text()), schema="app",
    )
    monitor_table = sa.table(
        "monitors", sa.column("user_id", sa.Uuid()), sa.column("project_id", sa.Uuid()),
        sa.column("environment_id", sa.Uuid()), sa.column("id", sa.Uuid()),
        sa.column("name", sa.Text()), sa.column("description", sa.Text()),
        sa.column("tag", sa.Text()), sa.column("url", sa.Text()),
        sa.column("status", sa.Boolean()), schema="app",
    )
    op.bulk_insert(project_table, projects)
    op.bulk_insert(environment_table, environments)
    op.bulk_insert(monitor_table, monitors)


def downgrade() -> None:
    op.drop_index("ix_api_keys_user_created", table_name="api_keys", schema="app")
    op.drop_table("api_keys", schema="app")
    op.drop_index("ix_status_checks_monitor", table_name="status_checks", schema="app")
    op.drop_table("status_checks", schema="app")
    op.drop_table("monitors", schema="app")
    op.drop_table("environments", schema="app")
    op.drop_table("projects", schema="app")
