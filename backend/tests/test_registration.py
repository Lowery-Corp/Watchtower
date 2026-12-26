import unittest
from unittest.mock import AsyncMock, patch

import httpx
from fastapi import FastAPI

from api.v1.endpoints import auth
from db.dependencies import get_session


class RegistrationTests(unittest.IsolatedAsyncioTestCase):
    async def test_valid_registration_passes_normalized_email_to_auth_service(self):
        app = FastAPI()
        app.include_router(auth.router, prefix="/api/v1/auth")

        async def no_database_session():
            yield object()

        app.dependency_overrides[get_session] = no_database_session
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test") as client:
            with patch.object(auth, "register_user", AsyncMock(return_value={"ok": True})) as register:
                response = await client.post("/api/v1/auth/register", json={"username": "  USER@example.com ", "password": "Strongpass1!"})

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["ok"], True)
        register.assert_awaited_once_with(email="user@example.com", password="Strongpass1!")

    async def test_weak_password_rejected_before_auth_service(self):
        app = FastAPI()
        app.include_router(auth.router, prefix="/api/v1/auth")

        async def no_database_session():
            yield object()

        app.dependency_overrides[get_session] = no_database_session
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test") as client:
            with patch.object(auth, "register_user", AsyncMock()) as register:
                response = await client.post("/api/v1/auth/register", json={"username": "user@example.com", "password": "password"})

        self.assertEqual(response.status_code, 422)
        register.assert_not_awaited()
