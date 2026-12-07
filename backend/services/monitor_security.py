from __future__ import annotations

import asyncio
import ipaddress
import socket
from contextlib import asynccontextmanager
from typing import AsyncIterator, Iterable
from urllib.parse import urlsplit

import httpcore
import httpx
from httpx._transports.default import AsyncResponseStream, map_httpcore_exceptions


ALLOWED_SCHEMES = {"http", "https"}
MAX_RESPONSE_BYTES = 1_048_576
MAX_CONCURRENT_CHECKS = 20
MAX_MONITORS_PER_USER = 100
REQUEST_TIMEOUT = httpx.Timeout(connect=3.0, read=5.0, write=5.0, pool=3.0)
TOTAL_REQUEST_TIMEOUT = 10.0
_check_semaphore = asyncio.Semaphore(MAX_CONCURRENT_CHECKS)


def _is_public_address(address: ipaddress.IPv4Address | ipaddress.IPv6Address) -> bool:
    return (
        address.is_global
        and not address.is_private
        and not address.is_loopback
        and not address.is_link_local
        and not address.is_multicast
        and not address.is_unspecified
        and not address.is_reserved
    )


def validate_monitor_url(url: str) -> str:
    parsed = urlsplit(url)
    if parsed.scheme.lower() not in ALLOWED_SCHEMES:
        raise ValueError("monitor URL must use http or https")
    if not parsed.hostname or parsed.username or parsed.password or parsed.fragment:
        raise ValueError("monitor URL is not allowed")
    try:
        port = parsed.port
    except ValueError as exc:
        raise ValueError("monitor URL has an invalid port") from exc
    if port is None:
        port = 443 if parsed.scheme.lower() == "https" else 80
    try:
        address = ipaddress.ip_address(parsed.hostname)
    except ValueError:
        address = None
    if address is not None and not _is_public_address(address):
        raise ValueError("monitor URL destination is not public")
    return parsed.geturl()


async def resolve_public_addresses(host: str, port: int) -> list[ipaddress._BaseAddress]:
    try:
        records = await asyncio.to_thread(
            socket.getaddrinfo,
            host,
            port,
            type=socket.SOCK_STREAM,
        )
    except OSError as exc:
        raise ValueError("monitor URL could not be resolved") from exc

    addresses: list[ipaddress._BaseAddress] = []
    for record in records:
        try:
            address = ipaddress.ip_address(record[4][0])
        except ValueError as exc:
            raise ValueError("monitor URL resolved to an invalid address") from exc
        if not _is_public_address(address):
            raise ValueError("monitor URL resolved to a non-public address")
        if address not in addresses:
            addresses.append(address)
    if not addresses:
        raise ValueError("monitor URL did not resolve")
    return addresses


class _PinnedNetworkBackend(httpcore.AsyncNetworkBackend):
    def __init__(self, address: ipaddress._BaseAddress) -> None:
        self._address = str(address)
        self._backend = httpcore.AnyIOBackend()

    async def connect_tcp(self, host: str, port: int, timeout: float | None = None, local_address: str | None = None, socket_options: Iterable = None):
        return await self._backend.connect_tcp(
            self._address,
            port,
            timeout=timeout,
            local_address=local_address,
            socket_options=socket_options,
        )

    async def connect_unix_socket(self, path: str, socket_options: Iterable = None):
        raise OSError("Unix sockets are not allowed for monitor checks")

    async def sleep(self, seconds: float) -> None:
        await self._backend.sleep(seconds)


class _PinnedTransport(httpx.AsyncBaseTransport):
    def __init__(self, address: ipaddress._BaseAddress) -> None:
        self._pool = httpcore.AsyncConnectionPool(
            network_backend=_PinnedNetworkBackend(address),
            max_connections=1,
            max_keepalive_connections=0,
        )

    async def handle_async_request(self, request: httpx.Request) -> httpx.Response:
        assert isinstance(request.stream, httpx.AsyncByteStream)
        core_request = httpcore.Request(
            method=request.method,
            url=httpcore.URL(
                scheme=request.url.raw_scheme,
                host=request.url.raw_host,
                port=request.url.port,
                target=request.url.raw_path,
            ),
            headers=request.headers.raw,
            content=request.stream,
            extensions=request.extensions,
        )
        with map_httpcore_exceptions():
            response = await self._pool.handle_async_request(core_request)
        return httpx.Response(
            status_code=response.status,
            headers=response.headers,
            stream=AsyncResponseStream(response.stream),
            extensions=response.extensions,
            request=request,
        )

    async def aclose(self) -> None:
        await self._pool.aclose()


async def _read_bounded(response: httpx.Response) -> None:
    total = 0
    async for chunk in response.aiter_bytes():
        total += len(chunk)
        if total > MAX_RESPONSE_BYTES:
            raise ValueError("monitor response exceeded the size limit")


@asynccontextmanager
async def monitor_request(url: str) -> AsyncIterator[httpx.Response]:
    async with _check_semaphore:
        async with asyncio.timeout(TOTAL_REQUEST_TIMEOUT):
            safe_url = validate_monitor_url(url)
            parsed = urlsplit(safe_url)
            port = parsed.port or (443 if parsed.scheme.lower() == "https" else 80)
            addresses = await resolve_public_addresses(parsed.hostname or "", port)
            async with httpx.AsyncClient(
                transport=_PinnedTransport(addresses[0]),
                follow_redirects=False,
                timeout=REQUEST_TIMEOUT,
                trust_env=False,
            ) as client:
                async with client.stream("GET", safe_url) as response:
                    await _read_bounded(response)
                    yield response
