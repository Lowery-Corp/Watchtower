"""Persistent monitoring resources owned by external Vaults user IDs."""

from datetime import datetime
from uuid import UUID, uuid4

from sqlalchemy import BigInteger, Boolean, DateTime, ForeignKeyConstraint, Index, Text, Uuid
from sqlalchemy.orm import Mapped, mapped_column, relationship

from db.base import Base


class Project(Base):
    __tablename__ = "projects"

    user_id: Mapped[UUID] = mapped_column(Uuid, primary_key=True)
    id: Mapped[UUID] = mapped_column(Uuid, primary_key=True, default=uuid4)
    name: Mapped[str] = mapped_column(Text, nullable=False)
    description: Mapped[str | None] = mapped_column(Text)

    environments: Mapped[list["Environment"]] = relationship(
        back_populates="project", cascade="all, delete-orphan", passive_deletes=True
    )


class Environment(Base):
    __tablename__ = "environments"
    __table_args__ = (
        ForeignKeyConstraint(
            ["user_id", "project_id"], ["app.projects.user_id", "app.projects.id"], ondelete="CASCADE"
        ),
    )

    user_id: Mapped[UUID] = mapped_column(Uuid, primary_key=True)
    project_id: Mapped[UUID] = mapped_column(Uuid, primary_key=True)
    id: Mapped[UUID] = mapped_column(Uuid, primary_key=True, default=uuid4)
    name: Mapped[str] = mapped_column(Text, nullable=False)
    description: Mapped[str | None] = mapped_column(Text)

    project: Mapped[Project] = relationship(back_populates="environments")
    monitors: Mapped[list["Monitor"]] = relationship(
        back_populates="environment", cascade="all, delete-orphan", passive_deletes=True
    )


class Monitor(Base):
    __tablename__ = "monitors"
    __table_args__ = (
        ForeignKeyConstraint(
            ["user_id", "project_id", "environment_id"],
            ["app.environments.user_id", "app.environments.project_id", "app.environments.id"],
            ondelete="CASCADE",
        ),
    )

    user_id: Mapped[UUID] = mapped_column(Uuid, primary_key=True)
    project_id: Mapped[UUID] = mapped_column(Uuid, primary_key=True)
    environment_id: Mapped[UUID] = mapped_column(Uuid, primary_key=True)
    id: Mapped[UUID] = mapped_column(Uuid, primary_key=True, default=uuid4)
    name: Mapped[str] = mapped_column(Text, nullable=False)
    description: Mapped[str | None] = mapped_column(Text)
    tag: Mapped[str] = mapped_column(Text, nullable=False)
    url: Mapped[str] = mapped_column(Text, nullable=False)
    status: Mapped[bool | None] = mapped_column(Boolean)

    environment: Mapped[Environment] = relationship(back_populates="monitors")
    checks: Mapped[list["StatusCheck"]] = relationship(
        back_populates="monitor", cascade="all, delete-orphan", passive_deletes=True,
        order_by="StatusCheck.checked_at",
    )


class StatusCheck(Base):
    __tablename__ = "status_checks"
    __table_args__ = (
        ForeignKeyConstraint(
            ["user_id", "project_id", "environment_id", "monitor_id"],
            ["app.monitors.user_id", "app.monitors.project_id", "app.monitors.environment_id", "app.monitors.id"],
            ondelete="CASCADE",
        ),
        Index("ix_status_checks_monitor", "user_id", "project_id", "environment_id", "monitor_id", "checked_at"),
    )

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    user_id: Mapped[UUID] = mapped_column(Uuid, nullable=False)
    project_id: Mapped[UUID] = mapped_column(Uuid, nullable=False)
    environment_id: Mapped[UUID] = mapped_column(Uuid, nullable=False)
    monitor_id: Mapped[UUID] = mapped_column(Uuid, nullable=False)
    status: Mapped[bool] = mapped_column(Boolean, nullable=False)
    checked_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)

    monitor: Mapped[Monitor] = relationship(back_populates="checks")
