"""API-key persistence; plaintext credentials are never stored."""

from datetime import datetime, timezone
from typing import Any
from uuid import UUID, uuid4

from sqlalchemy import select

from db.session import AsyncSessionLocal
from models.api_key import ApiKey
from security.api_key_crypto import digest_api_key, generate_api_key, parse_api_key, verify_api_key


def _metadata(record: ApiKey) -> dict[str, Any]:
    return {
        "id": record.id, "user_id": record.user_id, "name": record.name,
        "key_prefix": record.key_prefix, "created_at": record.created_at,
        "expires_at": record.expires_at, "last_used_at": record.last_used_at,
        "revoked_at": record.revoked_at,
    }


async def create_api_key(
    *, user_id: UUID, name: str, expires_at: datetime | None,
) -> tuple[dict[str, Any], str]:
    value, prefix, digest = generate_api_key()
    record = ApiKey(
        id=uuid4(), user_id=user_id, name=name, key_prefix=prefix, key_digest=digest,
        created_at=datetime.now(timezone.utc), expires_at=expires_at,
    )
    async with AsyncSessionLocal.begin() as session:
        session.add(record)
    return _metadata(record), value


async def list_api_keys(*, user_id: UUID) -> list[dict[str, Any]]:
    async with AsyncSessionLocal() as session:
        records = (await session.scalars(
            select(ApiKey).where(ApiKey.user_id == user_id).order_by(ApiKey.created_at.desc())
        )).all()
        return [_metadata(record) for record in records]


async def revoke_api_key(*, user_id: UUID, key_id: UUID) -> dict[str, Any] | None:
    async with AsyncSessionLocal.begin() as session:
        record = await session.get(ApiKey, key_id)
        if record is None or record.user_id != user_id:
            return None
        if record.revoked_at is None:
            record.revoked_at = datetime.now(timezone.utc)
        return _metadata(record)


async def authenticate_api_key(value: str | None) -> dict[str, Any] | None:
    if not value:
        return None
    try:
        prefix = parse_api_key(value)
    except ValueError:
        return None
    digest = digest_api_key(value)
    now = datetime.now(timezone.utc)
    async with AsyncSessionLocal.begin() as session:
        record = await session.scalar(select(ApiKey).where(
            ApiKey.key_prefix == prefix, ApiKey.key_digest == digest,
        ))
        if record is None or not verify_api_key(value, record.key_digest):
            return None
        if record.revoked_at is not None or (record.expires_at is not None and record.expires_at <= now):
            return None
        record.last_used_at = now
        return _metadata(record)
