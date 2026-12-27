import unittest
from unittest.mock import AsyncMock, patch

import httpx
from fastapi import Request, Response
from fastapi.exceptions import HTTPException

from api.v1.endpoints import auth
from schemas.user import UserLogin


class FakeRedis:
    pass


def request_with_redis() -> Request:
    app = type("App", (), {"state": type("State", (), {"redis": FakeRedis()})()})()
    return Request({
        "type": "http",
        "method": "POST",
        "path": "/api/v1/auth/login",
        "client": ("198.51.100.10", 443),
        "headers": [],
        "app": app,
    })


class AuthenticationErrorMappingTests(unittest.IsolatedAsyncioTestCase):
    async def test_explicit_vaults_rejection_remains_401(self) -> None:
        request = request_with_redis()
        response = Response()
        upstream_request = httpx.Request("POST", "https://auth.invalid/api/v1/auth/login")
        rejection = httpx.HTTPStatusError(
            "invalid credentials",
            request=upstream_request,
            response=httpx.Response(401, request=upstream_request),
        )
        with patch.object(auth, "consume_rate_limit", AsyncMock(return_value=True)), patch.object(
            auth, "login", AsyncMock(side_effect=rejection)
        ):
            result = await auth.login_route(UserLogin(username="user@example.com", password="wrong"), request, response)

        self.assertEqual(response.status_code, 401)
        self.assertEqual(result, {"ok": False, "message": "Invalid username or password"})

    async def test_vaults_forbidden_response_returns_502(self) -> None:
        request = request_with_redis()
        response = Response()
        upstream_request = httpx.Request("POST", "https://auth.invalid/api/v1/auth/login")
        rejection = httpx.HTTPStatusError(
            "forbidden",
            request=upstream_request,
            response=httpx.Response(403, request=upstream_request),
        )
        with patch.object(auth, "consume_rate_limit", AsyncMock(return_value=True)), patch.object(
            auth, "login", AsyncMock(side_effect=rejection)
        ):
            with self.assertRaises(HTTPException) as raised:
                await auth.login_route(UserLogin(username="user@example.com", password="wrong"), request, response)

        self.assertEqual(raised.exception.status_code, 502)

    async def test_vaults_network_failure_returns_503(self) -> None:
        request = request_with_redis()
        response = Response()
        upstream_request = httpx.Request("POST", "https://auth.invalid/api/v1/auth/login")
        with patch.object(auth, "consume_rate_limit", AsyncMock(return_value=True)), patch.object(
            auth, "login", AsyncMock(side_effect=httpx.ConnectError("connection failed", request=upstream_request))
        ):
            with self.assertRaises(HTTPException) as raised:
                await auth.login_route(UserLogin(username="user@example.com", password="wrong"), request, response)

        self.assertEqual(raised.exception.status_code, 503)
        self.assertEqual(response.status_code, 200)

    async def test_invalid_vaults_response_returns_502(self) -> None:
        request = request_with_redis()
        response = Response()
        with patch.object(auth, "consume_rate_limit", AsyncMock(return_value=True)), patch.object(
            auth, "login", AsyncMock(side_effect=ValueError("missing token"))
        ):
            with self.assertRaises(HTTPException) as raised:
                await auth.login_route(UserLogin(username="user@example.com", password="wrong"), request, response)

        self.assertEqual(raised.exception.status_code, 502)
        self.assertEqual(response.status_code, 200)

    async def test_malformed_vaults_shape_returns_502(self) -> None:
        request = request_with_redis()
        response = Response()
        with patch.object(auth, "consume_rate_limit", AsyncMock(return_value=True)), patch.object(
            auth, "login", AsyncMock(side_effect=AttributeError("list has no attribute get"))
        ):
            with self.assertRaises(HTTPException) as raised:
                await auth.login_route(UserLogin(username="user@example.com", password="wrong"), request, response)

        self.assertEqual(raised.exception.status_code, 502)
        self.assertEqual(response.status_code, 200)


if __name__ == "__main__":
    unittest.main()
