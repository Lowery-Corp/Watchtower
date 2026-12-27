import unittest
from unittest.mock import AsyncMock, patch
from uuid import UUID

from fastapi import Request, Response

from api.v1.endpoints import auth
from core.config import settings
from repositories.auth import blacklist_token, get_user_from_token


class FakeResponse:
    def __init__(self, status_code: int) -> None:
        self.status_code = status_code


class FakeHttpClient:
    def __init__(self, response: FakeResponse) -> None:
        self.response = response
        self.calls: list[dict] = []

    async def post(self, url: str, **kwargs):
        self.calls.append({"url": url, **kwargs})
        return self.response


class StatefulVaultsResponse:
    def __init__(self, status_code: int, payload: dict) -> None:
        self.status_code = status_code
        self.payload = payload

    def json(self) -> dict:
        return self.payload

    def raise_for_status(self) -> None:
        return None


class StatefulVaultsClient:
    def __init__(self) -> None:
        self.revoked = False

    async def post(self, url: str, **kwargs):
        if url.endswith("/api/v1/auth/me"):
            if self.revoked:
                return StatefulVaultsResponse(200, {})
            return StatefulVaultsResponse(
                200,
                {"id": str(UUID("2e5ab28a-4ddf-48a1-ad0a-ace98ef64832")), "username": "user@example.com"},
            )
        if url.endswith("/api/v1/auth/logout"):
            self.revoked = kwargs.get("headers") == {"token": "opaque-token"}
            return StatefulVaultsResponse(200 if self.revoked else 401, {})
        raise AssertionError(f"unexpected Vaults URL: {url}")


def request_with_cookie(cookie_value: str | None) -> Request:
    headers = [] if cookie_value is None else [(b"cookie", f"{settings.cookie_key}={cookie_value}".encode())]
    return Request({"type": "http", "method": "POST", "path": "/api/v1/auth/logout", "headers": headers})


class LogoutTests(unittest.IsolatedAsyncioTestCase):
    async def test_blacklist_uses_vaults_application_token_header(self) -> None:
        client = FakeHttpClient(FakeResponse(200))
        with patch("repositories.auth.http_client", client):
            result = await blacklist_token("opaque-token")

        self.assertTrue(result)
        self.assertEqual(client.calls[0]["headers"], {"token": "opaque-token"})
        self.assertTrue(client.calls[0]["url"].endswith("/api/v1/auth/logout"))

    async def test_logout_revokes_configured_cookie_and_deletes_same_cookie(self) -> None:
        response = Response()
        deletion_seen_during_revoke: list[bool] = []

        async def revoke(token: str) -> bool:
            deletion_seen_during_revoke.append(any(key == b"set-cookie" for key, _ in response.raw_headers))
            return True

        with patch.object(settings, "cookie_key", "watchtower_session"):
            request = request_with_cookie("opaque-token")
            with patch.object(auth, "blacklist_token", side_effect=revoke) as revoke_mock:
                result = await auth.logout_route(response=response, request=request)

        self.assertEqual(result, {"ok": True})
        revoke_mock.assert_awaited_once_with("opaque-token")
        self.assertEqual(deletion_seen_during_revoke, [False])
        set_cookie = next(value.decode() for key, value in response.raw_headers if key == b"set-cookie")
        self.assertTrue(set_cookie.startswith("watchtower_session="))
        self.assertIn("Max-Age=0", set_cookie)
        self.assertIn("Path=/", set_cookie)
        self.assertIn("HttpOnly", set_cookie)
        self.assertIn("Secure", set_cookie)
        self.assertIn("SameSite=lax", set_cookie)

    async def test_logout_rejects_reuse_of_same_token_after_vaults_revocation(self) -> None:
        client = StatefulVaultsClient()
        response = Response()
        request = request_with_cookie("opaque-token")

        with patch("repositories.auth.http_client", client):
            before = await get_user_from_token("opaque-token")
            result = await auth.logout_route(response=response, request=request)
            after = await get_user_from_token("opaque-token")

        self.assertIsNotNone(before)
        self.assertEqual(result, {"ok": True})
        self.assertIsNone(after)

    async def test_logout_fails_closed_when_vaults_does_not_revoke(self) -> None:
        response = Response()
        request = request_with_cookie("opaque-token")

        with patch.object(auth, "blacklist_token", AsyncMock(return_value=False)):
            with self.assertRaises(Exception) as raised:
                await auth.logout_route(response=response, request=request)

        self.assertEqual(getattr(raised.exception, "status_code", None), 502)
        self.assertFalse(any(key == b"set-cookie" for key, _ in response.raw_headers))


if __name__ == "__main__":
    unittest.main()
