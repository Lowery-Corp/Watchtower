import hashlib
import hmac
import secrets
from datetime import datetime, timezone
from typing import Any
from uuid import UUID

from db.database import database

KEY_PREFIX = "wtk_v1"


def generate_api_key() -> tuple[str, str, bytes]:
    public_prefix = secrets.token_hex(6)
    secret = secrets.token_urlsafe(32)
    value = f"{KEY_PREFIX}_{public_prefix}_{secret}"
    return value, public_prefix, digest_api_key(value)


def parse_api_key(value: str) -> str:
    parts = value.split("_", 3)
    if len(parts) != 4 or "_".join(parts[:2]) != KEY_PREFIX:
        raise ValueError("Invalid API key format")
    if not parts[2] or not parts[3] or len(parts[3]) < 40:
        raise ValueError("Invalid API key format")
    return parts[2]


def digest_api_key(value: str) -> bytes:
    return hashlib.sha256(b"watchtower-api-key:v1\0" + value.encode("utf-8")).digest()


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _keys_for(user_id: UUID) -> dict[UUID, dict[str, Any]]:
    return database.setdefault(user_id, {}).setdefault("api_keys", {})


def create_api_key(
    *,
    user_id: UUID,
    name: str,
    expires_at: datetime | None,
) -> tuple[dict[str, Any], str]:
    value, prefix, digest = generate_api_key()
    record = {
        "id": UUID(int=secrets.randbits(128)),
        "user_id": user_id,
        "name": name,
        "key_prefix": prefix,
        "key_digest": digest,
        "key": value,
        "created_at": _now(),
        "expires_at": expires_at,
        "last_used_at": None,
        "revoked_at": None,
    }
    _keys_for(user_id)[record["id"]] = record
    return record, value


def list_api_keys(*, user_id: UUID) -> list[dict[str, Any]]:
    return sorted(_keys_for(user_id).values(), key=lambda record: record["created_at"], reverse=True)


def revoke_api_key(*, user_id: UUID, key_id: UUID) -> dict[str, Any] | None:
    record = _keys_for(user_id).get(key_id)
    if record is None:
        return None
    if record["revoked_at"] is None:
        record["revoked_at"] = _now()
    return record


def authenticate_api_key(value: str | None) -> dict[str, Any] | None:
    if not value:
        return None
    try:
        parse_api_key(value)
    except ValueError:
        return None
    digest = digest_api_key(value)
    now = _now()
    matched: dict[str, Any] | None = None
    for user_data in database.values():
        for record in user_data.get("api_keys", {}).values():
            if hmac.compare_digest(record["key_digest"], digest):
                matched = record
                break
        if matched is not None:
            break
    if matched is None or matched["revoked_at"] is not None:
        return None
    if matched["expires_at"] is not None and matched["expires_at"] <= now:
        return None
    matched["last_used_at"] = now
    return matched
