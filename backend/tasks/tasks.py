import asyncio
import logging

from sqlalchemy import select

from cache.keys import invalidate_monitor_cache
from db.session import AsyncSessionLocal
from models.monitoring import Monitor
from repositories.monitors import run_status_check, delete_old_status_history
from services.monitor_security import MAX_CONCURRENT_CHECKS

logger = logging.getLogger(__name__)
CHECK_INTERVAL_SECONDS = 60


async def monitor_ids():
    """Read a snapshot of monitor identifiers without loading their history."""
    async with AsyncSessionLocal() as session:
        rows = await session.execute(select(
            Monitor.user_id, Monitor.project_id, Monitor.environment_id, Monitor.id,
        ))
        return [tuple(row) for row in rows]


async def check_monitors_once(redis) -> None:
    async def check_one(user_id, project_id, environment_id, monitor_id):
        try:
            await run_status_check(user_id, project_id, environment_id, monitor_id)
            await invalidate_monitor_cache(redis, user_id, project_id, environment_id, monitor_id)
        except KeyError:
            # A monitor can be deleted after the ID snapshot is taken.
            return
        except Exception:
            logger.exception("Monitor check failed")

    ids = await monitor_ids()
    for offset in range(0, len(ids), MAX_CONCURRENT_CHECKS):
        batch = ids[offset:offset + MAX_CONCURRENT_CHECKS]
        await asyncio.gather(*(check_one(*ids) for ids in batch))


async def site_check(redis) -> None:
    loop = asyncio.get_running_loop()
    while True:
        started = loop.time()
        await check_monitors_once(redis)
        await asyncio.sleep(max(0, CHECK_INTERVAL_SECONDS - (loop.time() - started)))


async def cleanup_status_history() -> None:
    while True:
        for ids in await monitor_ids():
            try:
                await delete_old_status_history(*ids)
            except KeyError:
                continue
        await asyncio.sleep(3600)  # Run every hour
