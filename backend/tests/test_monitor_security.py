import unittest
from ipaddress import ip_address
from unittest.mock import AsyncMock, patch

from pydantic import ValidationError

from schemas.monitors import CreateMonitorRequest
from services.monitor_security import resolve_public_addresses


class MonitorSecurityTests(unittest.IsolatedAsyncioTestCase):
    def test_monitor_url_requires_http_or_https(self) -> None:
        with self.assertRaises(ValidationError):
            CreateMonitorRequest(tag="x", url="file:///etc/passwd", name="unsafe")

    def test_monitor_url_rejects_private_ip_literal(self) -> None:
        with self.assertRaises(ValidationError):
            CreateMonitorRequest(tag="x", url="http://127.0.0.1:8000", name="unsafe")

    async def test_dns_resolution_rejects_any_private_result(self) -> None:
        with patch("services.monitor_security.asyncio.to_thread", AsyncMock(side_effect=lambda fn, *args, **kwargs: fn(*args, **kwargs))), patch(
            "services.monitor_security.socket.getaddrinfo",
            return_value=[
                (2, 1, 6, "", ("93.184.216.34", 80)),
                (2, 1, 6, "", ("10.0.0.7", 80)),
            ],
        ):
            with self.assertRaises(ValueError):
                await resolve_public_addresses("example.com", 80)

    async def test_dns_resolution_returns_unique_public_addresses(self) -> None:
        with patch("services.monitor_security.asyncio.to_thread", AsyncMock(side_effect=lambda fn, *args, **kwargs: fn(*args, **kwargs))), patch(
            "services.monitor_security.socket.getaddrinfo",
            return_value=[
                (2, 1, 6, "", ("93.184.216.34", 80)),
                (2, 1, 6, "", ("93.184.216.34", 80)),
            ],
        ):
            result = await resolve_public_addresses("example.com", 80)

        self.assertEqual(result, [ip_address("93.184.216.34")])


if __name__ == "__main__":
    unittest.main()
