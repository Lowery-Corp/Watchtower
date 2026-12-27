from typing import Any
from uuid import UUID

from repositories.helpers import gen_id
from db.database import database
from schemas.projects import CreateProjectRequest, UpdateProjectRequest



async def get_projects(
    user_id: UUID,
    project_id: UUID|None = None,
) -> dict[str, Any]:

    if project_id:
        user_projects: dict[str, Any] = database.get(user_id, {"projects": {}})
        project: dict[str, Any] = user_projects["projects"].get(project_id, {})
        return project
    elif not project_id:
        user_data: dict[str, Any] = database.get(user_id, {"projects": {}})
        return {"projects": user_data.get("projects", {})}


async def create_project(
    new_project_body: CreateProjectRequest,
    user_id: UUID,
) -> dict[str, str | Any]:
    new_project: dict[str, Any] = {
        "id": gen_id(),
        "name": new_project_body.name,
        "description": new_project_body.description or "No description provided",
    }

    if user_id not in database:
        database[user_id] = {"projects": {}}

    database[user_id]["projects"][new_project["id"]] = new_project
    return await get_projects(user_id, new_project["id"])


async def update_project(
    updated_project_body: UpdateProjectRequest,
    project_id: UUID,
    user_id: UUID,
) -> dict[str, str | Any]:
    current_project: dict[str, Any] = await get_projects(user_id, project_id)

    if not current_project:
        return {"error": "Project not found"}

    current_project["name"] = updated_project_body.name or current_project.get("name", "No name provided")
    current_project["description"] = updated_project_body.description or current_project.get("description", "No description provided")

    database[user_id][project_id] = current_project
    return current_project


async def delete_project(
    project_id: UUID,
    user_id: UUID,
) -> dict[str, str | Any]:
    current_project: dict[str, Any] = await get_projects(user_id, project_id)

    if not current_project:
        return {"error": "Project not found"}

    del database[user_id]["projects"][project_id]
    return {"ok": True }
