"""SQLAlchemy-backed project operations scoped to a Vaults user ID."""

from typing import Any
from uuid import UUID, uuid4

from sqlalchemy import select
from sqlalchemy.orm import selectinload

from db.serialization import project_data
from db.session import AsyncSessionLocal
from models.monitoring import Environment, Monitor, Project
from schemas.database import ProjectCollectionData
from schemas.projects import CreateProjectRequest, UpdateProjectRequest


def _project_graph():
    return selectinload(Project.environments).selectinload(Environment.monitors).selectinload(Monitor.checks)


async def get_projects(user_id: UUID, project_id: UUID | None = None) -> dict[str, Any]:
    async with AsyncSessionLocal() as session:
        query = select(Project).where(Project.user_id == user_id).options(_project_graph())
        if project_id is not None:
            query = query.where(Project.id == project_id)
        projects = (await session.scalars(query)).all()
        if project_id is not None:
            return project_data(projects[0]).model_dump() if projects else {}
        return ProjectCollectionData(
            projects={project.id: project_data(project) for project in projects}
        ).model_dump()


async def create_project(new_project_body: CreateProjectRequest, user_id: UUID) -> dict[str, Any]:
    project_id = uuid4()
    async with AsyncSessionLocal.begin() as session:
        session.add(Project(
            user_id=user_id, id=project_id, name=new_project_body.name,
            description=new_project_body.description or "No description provided",
        ))
    return await get_projects(user_id, project_id)


async def update_project(
    updated_project_body: UpdateProjectRequest, project_id: UUID, user_id: UUID,
) -> dict[str, Any]:
    async with AsyncSessionLocal.begin() as session:
        project = await session.get(Project, (user_id, project_id))
        if project is None:
            return {"error": "Project not found"}
        if updated_project_body.name is not None:
            project.name = updated_project_body.name
        if updated_project_body.description is not None:
            project.description = updated_project_body.description
    return await get_projects(user_id, project_id)


async def delete_project(project_id: UUID, user_id: UUID) -> dict[str, Any]:
    async with AsyncSessionLocal.begin() as session:
        project = await session.get(Project, (user_id, project_id))
        if project is None:
            return {"error": "Project not found"}
        await session.delete(project)
    return {"ok": True}
