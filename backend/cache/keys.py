"""Cache keys and invalidation for nested monitoring resources."""

from uuid import UUID


def project_cache_key(user_id: UUID, project_id: UUID | None = None) -> str:
    user = user_id.hex
    project = project_id.hex if project_id is not None else "all"
    return f"projects:{user}:{project}"


def monitor_cache_key(
    user_id: UUID,
    project_id: UUID,
    environment_id: UUID,
    monitor_id: UUID | None = None,
) -> str:
    monitor = monitor_id.hex if monitor_id is not None else "all"
    return f"monitors:{user_id.hex}:{project_id.hex}:{environment_id.hex}:{monitor}"


async def invalidate_project_cache(redis, user_id: UUID, project_id: UUID | None = None) -> None:
    keys = [project_cache_key(user_id)]
    if project_id is not None:
        keys.append(project_cache_key(user_id, project_id))
    await redis.delete(*keys)


async def invalidate_monitor_cache(
    redis,
    user_id: UUID,
    project_id: UUID,
    environment_id: UUID,
    monitor_id: UUID | None = None,
) -> None:
    keys = [monitor_cache_key(user_id, project_id, environment_id)]
    if monitor_id is not None:
        keys.append(monitor_cache_key(user_id, project_id, environment_id, monitor_id))
    keys.extend([project_cache_key(user_id), project_cache_key(user_id, project_id)])
    await redis.delete(*keys)
