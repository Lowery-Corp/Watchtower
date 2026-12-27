"""One-way protection for high-entropy API keys.

The plaintext is returned once at creation. Only a domain-separated digest is stored;
reversible encryption is unnecessary because the key is never retrieved again.
"""

import hashlib
import hmac
import secrets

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


def verify_api_key(value: str, stored_digest: bytes) -> bool:
    return hmac.compare_digest(digest_api_key(value), stored_digest)
