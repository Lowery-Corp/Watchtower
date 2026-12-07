from __future__ import annotations

import hashlib
import ipaddress
from typing import Any

from fastapi import Request

from core.config import settings


def _trusted_proxy_networks() -> list[ipaddress._BaseNetwork]:
    networks: list[ipaddress._BaseNetwork] = []
    for value in settings.trusted_proxy_cidrs.split(","):
        value = value.strip()
        if value:
            try:
                networks.append(ipaddress.ip_network(value, strict=False))
            except ValueError:
                continue
    return networks


def _is_trusted_proxy(address: str, networks: list[ipaddress._BaseNetwork]) -> bool:
    try:
        parsed = ipaddress.ip_address(address)
    except ValueError:
        return False
    return any(parsed in network for network in networks)


def get_client_ip(request: Request) -> str:
    peer = request.client.host if request.client else "0.0.0.0"
    networks = _trusted_proxy_networks()
    if not _is_trusted_proxy(peer, networks):
        return peer

    forwarded = request.headers.get("x-forwarded-for", "")
    forwarded_addresses = [item.strip() for item in forwarded.split(",") if item.strip()]
    for candidate in reversed(forwarded_addresses):
        try:
            ipaddress.ip_address(candidate)
        except ValueError:
            continue
        if not _is_trusted_proxy(candidate, networks):
            return candidate
    return peer


async def consume_rate_limit(redis: Any, key: str, *, limit: int, window_seconds: int) -> bool:
    pipeline = redis.pipeline(transaction=True)
    pipeline.incr(key)
    pipeline.expire(key, window_seconds)
    result = await pipeline.execute()
    return int(result[0]) <= limit


def account_rate_key(username: str) -> str:
    normalized = username.strip().casefold().encode("utf-8")
    return hashlib.sha256(normalized).hexdigest()
