import unittest
from unittest.mock import AsyncMock, patch

from fastapi import Request

from services.rate_limit import consume_rate_limit, get_client_ip


class FakePipeline:
    def __init__(self, value: int):
        self.value = value
        self.commands = []

    def incr(self, key: str):
        self.commands.append(("incr", key))
        return self

    def expire(self, key: str, seconds: int):
        self.commands.append(("expire", key, seconds))
        return self

    async def execute(self):
        return [self.value, True]


class FakeRedis:
    def __init__(self, value: int):
        self.pipeline_instance = FakePipeline(value)

    def pipeline(self, transaction=True):
        self.transaction = transaction
        return self.pipeline_instance


class RateLimitTests(unittest.IsolatedAsyncioTestCase):
    def test_untrusted_peer_cannot_supply_forwarded_ip(self) -> None:
        request = Request({
            "type": "http",
            "client": ("198.51.100.10", 443),
            "headers": [(b"x-forwarded-for", b"203.0.113.8")],
        })
        with patch("services.rate_limit.settings.trusted_proxy_cidrs", "10.0.0.0/8"):
            self.assertEqual(get_client_ip(request), "198.51.100.10")

    def test_trusted_proxy_uses_first_untrusted_forwarded_address(self) -> None:
        request = Request({
            "type": "http",
            "client": ("10.0.0.4", 443),
            "headers": [(b"x-forwarded-for", b"203.0.113.8, 10.0.0.3")],
        })
        with patch("services.rate_limit.settings.trusted_proxy_cidrs", "10.0.0.0/8"):
            self.assertEqual(get_client_ip(request), "203.0.113.8")

    async def test_counter_is_atomic_and_returns_limit_state(self) -> None:
        redis = FakeRedis(value=6)
        allowed = await consume_rate_limit(redis, "rl:test", limit=5, window_seconds=60)
        self.assertFalse(allowed)
        self.assertEqual(redis.pipeline_instance.commands, [
            ("incr", "rl:test"),
            ("expire", "rl:test", 60),
        ])


if __name__ == "__main__":
    unittest.main()
