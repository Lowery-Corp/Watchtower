"""SQLAlchemy-backed environment operations."""

from typing import Any
from uuid import UUID, uuid4

from sqlalchemy import select
from sqlalchemy.orm import selectinload

from db.serialization import environment_data
from db.session import AsyncSessionLocal
from models.monitoring import Environment, Monitor, Project
from schemas.environments import CreateEnvironmentRequest, UpdateEnvironmentRequest


async def get_environments_by_project(
    user_id: UUID, project_id: UUID, environment_id: UUID | None = None,
) -> dict[Any, Any]:
    async with AsyncSessionLocal() as session:
        query = select(Environment).where(
            Environment.user_id == user_id, Environment.project_id == project_id,
        ).options(selectinload(Environment.monitors).selectinload(Monitor.checks))
        if environment_id is not None:
            query = query.where(Environment.id == environment_id)
        environments = (await session.scalars(query)).all()
        if environment_id is not None:
            return environment_data(environments[0]).model_dump() if environments else {"error": "Environment not found"}
        return {environment.id: environment_data(environment).model_dump() for environment in environments}


async def create_environment(
    new_environment_body: CreateEnvironmentRequest, project_id: UUID, user_id: UUID,
) -> dict[str, Any]:
    environment_id = uuid4()
    async with AsyncSessionLocal.begin() as session:
        if await session.get(Project, (user_id, project_id)) is None:
            return {"error": "Project not found"}
        session.add(Environment(
            user_id=user_id, project_id=project_id, id=environment_id,
            name=new_environment_body.name,
            description=new_environment_body.description or "No description provided",
        ))
    return await get_environments_by_project(user_id, project_id, environment_id)


async def update_environment(
    updated_environment_body: UpdateEnvironmentRequest,
    project_id: UUID, environment_id: UUID, user_id: UUID,
) -> dict[str, Any]:
    async with AsyncSessionLocal.begin() as session:
        environment = await session.get(Environment, (user_id, project_id, environment_id))
        if environment is None:
            return {"error": "Environment not found"}
        if updated_environment_body.name is not None:
            environment.name = updated_environment_body.name
        if updated_environment_body.description is not None:
            environment.description = updated_environment_body.description
    return await get_environments_by_project(user_id, project_id, environment_id)


async def delete_environment(project_id: UUID, environment_id: UUID, user_id: UUID) -> dict[str, Any]:
    async with AsyncSessionLocal.begin() as session:
        environment = await session.get(Environment, (user_id, project_id, environment_id))
        if environment is None:
            return {"error": "Environment not found"}
        await session.delete(environment)
    return {"message": "Environment deleted successfully"}
