import asyncio
from datetime import datetime
from typing import Any
from uuid import UUID

from db.database import database
from repositories.environments import get_environments_by_project
from repositories.helpers import gen_id
from schemas.monitors import CreateMonitorRequest, UpdateMonitorRequest
from services.monitor_security import MAX_MONITORS_PER_USER, monitor_request


_monitor_creation_locks: dict[UUID, asyncio.Lock] = {}


async def get_monitors(
    user_id: UUID,
    project_id: UUID,
    environment_id: UUID,
    monitor_id: UUID | None = None,
) -> dict[Any, Any]:
    if user_id not in database:
        return {"error": "no monitors found for user"}

    current_environment: dict[Any, Any] = await get_environments_by_project(user_id, project_id, environment_id)

    if not current_environment:
        return {"error": "Environment not found"}

    current_environment_monitors: dict[UUID, Any] = current_environment.get("monitors", {})
    if monitor_id:
        monitor = current_environment_monitors.get(monitor_id)
        if not monitor:
            return {"error": "Monitor not found"}
        return monitor
    return current_environment_monitors


def count_user_monitors(user_id: UUID) -> int:
    user_data = database.get(user_id, {})
    return sum(
        len(environment.get("monitors", {}))
        for project in user_data.get("projects", {}).values()
        for environment in project.get("environments", {}).values()
    )


async def create_monitor(
    new_monitor_body: CreateMonitorRequest,
    project_id: UUID,
    environment_id: UUID,
    user_id: UUID,
) -> dict[str, str | Any]:
    creation_lock = _monitor_creation_locks.setdefault(user_id, asyncio.Lock())
    async with creation_lock:
        if count_user_monitors(user_id) >= MAX_MONITORS_PER_USER:
            return {"error": "monitor quota exceeded"}

        new_monitor: dict[str, Any] = {
            "id": gen_id(),
            "tag": new_monitor_body.tag,
            "url": new_monitor_body.url,
            "name": new_monitor_body.name,
            "description": new_monitor_body.description or "No description provided",
        }

        if user_id not in database:
            database[user_id] = {"projects": {}}

        current_environment: dict[Any, Any] = await get_environments_by_project(user_id, project_id, environment_id)

        if not current_environment:
            return {"error": "Environment not found"}

        if "monitors" not in current_environment:
            current_environment["monitors"] = {}

        database[user_id]["projects"][project_id]["environments"][environment_id]["monitors"][new_monitor["id"]] = new_monitor

    await run_status_check(user_id, project_id, environment_id, new_monitor["id"])
    return await get_monitors(user_id, project_id, environment_id, new_monitor["id"])


async def update_monitor(
    updated_monitor_body: UpdateMonitorRequest,
    project_id: UUID,
    environment_id: UUID,
    monitor_id: UUID,
    user_id: UUID,
) -> dict[str, str | Any]:
    current_monitor: dict[str, Any] = await get_monitors(user_id, project_id, environment_id, monitor_id)

    if not current_monitor:
        return {"error": "Monitor not found"}

    current_monitor["tag"] = updated_monitor_body.tag or current_monitor.get("tag", "No tag provided")
    current_monitor["url"] = updated_monitor_body.url or current_monitor.get("url", "No URL provided")
    current_monitor["name"] = updated_monitor_body.name or current_monitor.get("name", "No name provided")
    current_monitor["description"] = updated_monitor_body.description or current_monitor.get("description", "No description provided")

    database[user_id]["projects"][project_id]["environments"][environment_id]["monitors"][monitor_id] = current_monitor
    await run_status_check(user_id, project_id, environment_id, monitor_id)
    return current_monitor


async def delete_monitor(
    project_id: UUID,
    environment_id: UUID,
    monitor_id: UUID,
    user_id: UUID,
) -> dict[str, str | Any]:
    current_monitor: dict[str, Any] = await get_monitors(user_id, project_id, environment_id, monitor_id)

    if not current_monitor:
        return {"error": "Monitor not found"}

    del database[user_id]["projects"][project_id]["environments"][environment_id]["monitors"][monitor_id]
    return {"message": "Monitor deleted successfully"}


async def update_monitor_uptime(
    user_id: UUID,
    project_id: UUID,
    environment_id: UUID,
    monitor_id: UUID,
    status: bool,
) -> bool:
    current_monitor: dict[str, Any] = await get_monitors(user_id, project_id, environment_id, monitor_id)
    if "status" not in current_monitor or "status_history" not in current_monitor:
        current_monitor["status"] = False
        current_monitor["status_history"] = []

    current_monitor["status"] = status
    status_history: dict[str, Any] = {
        "status": status,
        "timestamp": datetime.timestamp(datetime.now()),
    }
    current_monitor["status_history"].append(status_history)

    database[user_id]["projects"][project_id]["environments"][environment_id]["monitors"][monitor_id] = current_monitor
    return True


async def delete_old_status_history(
    user_id: UUID,
    project_id: UUID,
    environment_id: UUID,
    monitor_id: UUID,
    days_to_keep: int = 10,
) -> bool:
    current_monitor: dict[str, Any] = await get_monitors(user_id, project_id, environment_id, monitor_id)
    if "status_history" not in current_monitor:
        return False

    cutoff_timestamp = datetime.timestamp(datetime.now()) - (days_to_keep * 24 * 60 * 60)
    current_monitor["status_history"] = [
        entry for entry in current_monitor["status_history"] if entry["timestamp"] >= cutoff_timestamp
    ]

    database[user_id]["projects"][project_id]["environments"][environment_id]["monitors"][monitor_id] = current_monitor
    return True


async def run_status_check(
    user_id: UUID,
    project_id: UUID,
    environment_id: UUID,
    monitor_id: UUID,
) -> bool:
    current_monitor: dict[str, Any] = await get_monitors(user_id, project_id, environment_id, monitor_id)
    url = current_monitor.get("url")

    if not url:
        return False

    try:
        async with monitor_request(url) as response:
            status = response.is_success
    except Exception:
        status = False

    await update_monitor_uptime(user_id, project_id, environment_id, monitor_id, status)
    return status
