"""Persistent monitor CRUD, checks, and history retention."""

from datetime import datetime, timedelta, timezone
from typing import Any
from uuid import UUID, uuid4

from sqlalchemy import delete, func, select, text
from sqlalchemy.orm import selectinload

from db.serialization import monitor_data
from db.session import AsyncSessionLocal
from models.monitoring import Environment, Monitor, StatusCheck
from schemas.monitors import CreateMonitorRequest, UpdateMonitorRequest
from services.monitor_security import MAX_MONITORS_PER_USER, monitor_request


async def get_monitors(
    user_id: UUID, project_id: UUID, environment_id: UUID,
    monitor_id: UUID | None = None,
) -> dict[Any, Any]:
    async with AsyncSessionLocal() as session:
        query = select(Monitor).where(
            Monitor.user_id == user_id, Monitor.project_id == project_id,
            Monitor.environment_id == environment_id,
        ).options(selectinload(Monitor.checks))
        if monitor_id is not None:
            query = query.where(Monitor.id == monitor_id)
        monitors = (await session.scalars(query)).all()
        if monitor_id is not None:
            return monitor_data(monitors[0]).model_dump() if monitors else {"error": "Monitor not found"}
        return {monitor.id: monitor_data(monitor).model_dump() for monitor in monitors}


async def count_user_monitors(user_id: UUID) -> int:
    async with AsyncSessionLocal() as session:
        return int(await session.scalar(select(func.count()).select_from(Monitor).where(Monitor.user_id == user_id)) or 0)


async def create_monitor(
    new_monitor_body: CreateMonitorRequest,
    project_id: UUID, environment_id: UUID, user_id: UUID,
) -> dict[str, Any]:
    monitor_id = uuid4()
    async with AsyncSessionLocal.begin() as session:
        # The transaction lock keeps quotas correct across multiple API processes.
        lock_id = user_id.int & ((1 << 63) - 1)
        await session.execute(text("SELECT pg_advisory_xact_lock(:lock_id)"), {"lock_id": lock_id})
        count = await session.scalar(select(func.count()).select_from(Monitor).where(Monitor.user_id == user_id))
        if count is not None and count >= MAX_MONITORS_PER_USER:
            return {"error": "monitor quota exceeded"}
        if await session.get(Environment, (user_id, project_id, environment_id)) is None:
            return {"error": "Environment not found"}
        session.add(Monitor(
            user_id=user_id, project_id=project_id, environment_id=environment_id, id=monitor_id,
            tag=new_monitor_body.tag, url=new_monitor_body.url, name=new_monitor_body.name,
            description=new_monitor_body.description or "No description provided",
        ))
    await run_status_check(user_id, project_id, environment_id, monitor_id)
    return await get_monitors(user_id, project_id, environment_id, monitor_id)


async def update_monitor(
    updated_monitor_body: UpdateMonitorRequest,
    project_id: UUID, environment_id: UUID, monitor_id: UUID, user_id: UUID,
) -> dict[str, Any]:
    async with AsyncSessionLocal.begin() as session:
        monitor = await session.get(Monitor, (user_id, project_id, environment_id, monitor_id))
        if monitor is None:
            return {"error": "Monitor not found"}
        for field, value in updated_monitor_body.model_dump(exclude_unset=True).items():
            if value is not None:
                setattr(monitor, field, value)
    await run_status_check(user_id, project_id, environment_id, monitor_id)
    return await get_monitors(user_id, project_id, environment_id, monitor_id)


async def delete_monitor(
    project_id: UUID, environment_id: UUID, monitor_id: UUID, user_id: UUID,
) -> dict[str, Any]:
    async with AsyncSessionLocal.begin() as session:
        monitor = await session.get(Monitor, (user_id, project_id, environment_id, monitor_id))
        if monitor is None:
            return {"error": "Monitor not found"}
        await session.delete(monitor)
    return {"message": "Monitor deleted successfully"}


async def update_monitor_uptime(
    user_id: UUID, project_id: UUID, environment_id: UUID, monitor_id: UUID, status: bool,
) -> bool:
    async with AsyncSessionLocal.begin() as session:
        monitor = await session.get(Monitor, (user_id, project_id, environment_id, monitor_id))
        if monitor is None:
            return False
        monitor.status = status
        session.add(StatusCheck(
            user_id=user_id, project_id=project_id, environment_id=environment_id,
            monitor_id=monitor_id, status=status, checked_at=datetime.now(timezone.utc),
        ))
    return True


async def delete_old_status_history(
    user_id: UUID, project_id: UUID, environment_id: UUID, monitor_id: UUID,
    days_to_keep: int = 10,
) -> bool:
    cutoff = datetime.now(timezone.utc) - timedelta(days=days_to_keep)
    async with AsyncSessionLocal.begin() as session:
        result = await session.execute(delete(StatusCheck).where(
            StatusCheck.user_id == user_id, StatusCheck.project_id == project_id,
            StatusCheck.environment_id == environment_id, StatusCheck.monitor_id == monitor_id,
            StatusCheck.checked_at < cutoff,
        ))
    return bool(result.rowcount)


async def run_status_check(
    user_id: UUID, project_id: UUID, environment_id: UUID, monitor_id: UUID,
) -> bool:
    current_monitor = await get_monitors(user_id, project_id, environment_id, monitor_id)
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
