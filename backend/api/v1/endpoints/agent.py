from datetime import datetime
from typing import Any
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query

from auth.api_key_dependencies import get_current_api_key_user
from db.database import database
from schemas.user import AuthorizedUser
from services.monitor_statistics import build_monitor_statistics

router = APIRouter()


def _monitor_rows(user_id: UUID, project_id: UUID | None = None) -> list[dict[str, Any]]:
    user_data = database.get(user_id)
    if not user_data:
        return []
    rows = []
    for raw_project_id, project in user_data.get("projects", {}).items():
        if project_id is not None and raw_project_id != project_id:
            continue
        for raw_environment_id, environment in project.get("environments", {}).items():
            for raw_monitor_id, monitor in environment.get("monitors", {}).items():
                rows.append({
                    "project_id": raw_project_id,
                    "project_name": project.get("name"),
                    "environment_id": raw_environment_id,
                    "environment_name": environment.get("name"),
                    "monitor_id": raw_monitor_id,
                    "monitor": monitor,
                })
    return rows


def _serialize(row: dict[str, Any], start: datetime | None, end: datetime | None) -> dict[str, Any]:
    monitor = row["monitor"]
    return {
        "project_id": row["project_id"],
        "project_name": row["project_name"],
        "environment_id": row["environment_id"],
        "environment_name": row["environment_name"],
        "monitor_id": row["monitor_id"],
        "monitor": monitor,
        "statistics": build_monitor_statistics(monitor, start=start, end=end),
    }


@router.get("/monitors")
async def get_all_agent_monitors(
    start: datetime | None = Query(default=None, alias="from"),
    end: datetime | None = Query(default=None, alias="to"),
    current_user: AuthorizedUser = Depends(get_current_api_key_user),
) -> dict[str, Any]:
    if start and end and start > end:
        raise HTTPException(status_code=422, detail="from must be before to")
    rows = _monitor_rows(current_user.id)
    return {"count": len(rows), "monitors": [_serialize(row, start, end) for row in rows]}


@router.get("/projects/{project_id}/monitors")
async def get_project_agent_monitors(
    project_id: UUID,
    start: datetime | None = Query(default=None, alias="from"),
    end: datetime | None = Query(default=None, alias="to"),
    current_user: AuthorizedUser = Depends(get_current_api_key_user),
) -> dict[str, Any]:
    if start and end and start > end:
        raise HTTPException(status_code=422, detail="from must be before to")
    if project_id not in database.get(current_user.id, {}).get("projects", {}):
        raise HTTPException(status_code=404, detail="Project not found")
    rows = _monitor_rows(current_user.id, project_id)
    return {"count": len(rows), "monitors": [_serialize(row, start, end) for row in rows]}


@router.get("/monitors/{monitor_id}/stats")
async def get_monitor_agent_stats(
    monitor_id: UUID,
    start: datetime | None = Query(default=None, alias="from"),
    end: datetime | None = Query(default=None, alias="to"),
    current_user: AuthorizedUser = Depends(get_current_api_key_user),
) -> dict[str, Any]:
    if start and end and start > end:
        raise HTTPException(status_code=422, detail="from must be before to")
    for row in _monitor_rows(current_user.id):
        if row["monitor_id"] == monitor_id:
            return {
                "project_id": row["project_id"],
                "environment_id": row["environment_id"],
                "monitor_id": monitor_id,
                "statistics": build_monitor_statistics(row["monitor"], start=start, end=end),
            }
    raise HTTPException(status_code=404, detail="Monitor not found")
