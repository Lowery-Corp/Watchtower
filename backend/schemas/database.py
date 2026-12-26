"""Validated shapes returned from persistent monitoring records."""

from uuid import UUID

from pydantic import BaseModel, Field


class StatusCheckData(BaseModel):
    status: bool
    timestamp: float


class MonitorData(BaseModel):
    id: UUID
    name: str
    description: str | None = None
    tag: str
    url: str
    status: bool | None = None
    status_history: list[StatusCheckData] = Field(default_factory=list)


class EnvironmentData(BaseModel):
    id: UUID
    name: str
    description: str | None = None
    monitors: dict[UUID, MonitorData] = Field(default_factory=dict)


class ProjectData(BaseModel):
    id: UUID
    name: str
    description: str | None = None
    environments: dict[UUID, EnvironmentData] = Field(default_factory=dict)


class ProjectCollectionData(BaseModel):
    projects: dict[UUID, ProjectData] = Field(default_factory=dict)
