"""HTTP-level tests with isolated Redis and repositories; no external services."""

import json
import unittest
from unittest.mock import AsyncMock, patch
from uuid import UUID

import httpx
from fastapi import FastAPI

from api.v1.endpoints import health, projects, environments, monitors
from auth.dependencies import get_current_user
from schemas.user import AuthorizedUser


USER_ID = UUID("11111111-1111-4111-8111-111111111111")
PROJECT_ID = UUID("22222222-2222-4222-8222-222222222222")
ENVIRONMENT_ID = UUID("33333333-3333-4333-8333-333333333333")
MONITOR_ID = UUID("44444444-4444-4444-8444-444444444444")
BASE = "/api/v1/projects"
ENVIRONMENTS = f"{BASE}/{PROJECT_ID}/environments"
MONITORS = f"{ENVIRONMENTS}/{ENVIRONMENT_ID}/monitors"


class MemoryRedis:
    def __init__(self):
        self.data = {}
        self.deleted = []

    async def get(self, key):
        return self.data.get(key)

    async def set(self, key=None, value=None, ex=None, name=None, **kwargs):
        key = key or name
        self.data[key] = value
        return True

    async def delete(self, *keys):
        self.deleted.extend(keys)
        for key in keys:
            self.data.pop(key, None)
        return len(keys)


class HttpContractTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        async def test_user():
            return AuthorizedUser(id=USER_ID, username="test@example.com")

        self.app = FastAPI()
        self.redis = MemoryRedis()
        self.app.state.redis = self.redis
        self.app.include_router(health.router, prefix="/api/v1/health")
        self.app.include_router(projects.router, prefix=BASE)
        self.app.include_router(environments.router, prefix=BASE)
        self.app.include_router(monitors.router, prefix=BASE)
        self.app.dependency_overrides[get_current_user] = test_user
        self.client = httpx.AsyncClient(transport=httpx.ASGITransport(app=self.app), base_url="http://test")

    async def asyncTearDown(self):
        await self.client.aclose()
        self.app.dependency_overrides.clear()

    async def test_health_endpoints_have_expected_shapes(self):
        for path, expected in [("", "ok"), ("/ready", "ready"), ("/live", "alive")]:
            response = await self.client.get("/api/v1/health" + path)
            self.assertEqual(response.status_code, 200)
            self.assertIn(expected, response.json().values())
        self.assertIn("timestamp", (await self.client.get("/api/v1/health/live")).json())

    async def test_projects_cache_read_then_create_invalidates_list(self):
        payload = {str(PROJECT_ID): {"id": str(PROJECT_ID), "name": "API"}}
        with patch.object(projects, "get_projects", AsyncMock(return_value=payload)) as get_projects, patch.object(
            projects, "create_project", AsyncMock(return_value={"id": str(PROJECT_ID), "name": "API"})
        ) as create_project:
            first = await self.client.get(BASE)
            second = await self.client.get(BASE)
            created = await self.client.post(BASE, json={"name": "API", "description": "Public"})
        self.assertEqual(first.json(), payload)
        self.assertEqual(second.json(), payload)
        self.assertEqual(get_projects.await_count, 1)
        self.assertEqual(created.status_code, 200)
        self.assertEqual(create_project.await_args.kwargs["user_id"], USER_ID)
        self.assertIn(projects.project_cache_key(USER_ID), self.redis.deleted)

    async def test_project_validation_rejects_missing_name_and_bad_id(self):
        self.assertEqual((await self.client.post(BASE, json={"description": "No name"})).status_code, 422)
        self.assertEqual((await self.client.get(BASE + "/not-a-uuid")).status_code, 422)

    async def test_environment_route_passes_nested_ids_to_repository(self):
        with patch.object(environments, "create_environment", AsyncMock(return_value={"id": str(ENVIRONMENT_ID)})) as create:
            response = await self.client.post(ENVIRONMENTS, json={"name": "Production"})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(create.await_args.kwargs["project_id"], PROJECT_ID)
        self.assertEqual(create.await_args.kwargs["user_id"], USER_ID)
        self.assertIn(projects.project_cache_key(USER_ID), self.redis.deleted)
        self.assertIn(projects.project_cache_key(USER_ID, PROJECT_ID), self.redis.deleted)
        self.assertEqual((await self.client.post(ENVIRONMENTS, json={})).status_code, 422)

    async def test_project_update_and_delete_invalidate_list_and_detail(self):
        list_key = projects.project_cache_key(USER_ID)
        detail_key = projects.project_cache_key(USER_ID, PROJECT_ID)
        with patch.object(projects, "update_project", AsyncMock(return_value={"id": str(PROJECT_ID), "name": "Updated"})), patch.object(
            projects, "delete_project", AsyncMock(return_value={"ok": True})
        ):
            for method, url, body in [("PUT", f"{BASE}/{PROJECT_ID}", {"name": "Updated"}), ("DELETE", f"{BASE}/{PROJECT_ID}", None)]:
                self.redis.data[list_key] = json.dumps({"stale": True})
                self.redis.data[detail_key] = json.dumps({"stale": True})
                response = await self.client.request(method, url, json=body)
                self.assertEqual(response.status_code, 200)
                self.assertNotIn(list_key, self.redis.data)
                self.assertNotIn(detail_key, self.redis.data)

    async def test_monitor_url_validation_blocks_private_destinations_before_repository(self):
        with patch.object(monitors, "create_monitor", AsyncMock()) as create:
            for url in ["http://127.0.0.1/admin", "http://10.0.0.1/", "file:///etc/passwd", "https://user:pass@example.com"]:
                response = await self.client.post(MONITORS, json={"name": "Bad", "tag": "api", "url": url})
                self.assertEqual(response.status_code, 422, url)
        create.assert_not_awaited()

    async def test_monitor_quota_returns_429_and_does_not_invalidate_cache(self):
        with patch.object(monitors, "create_monitor", AsyncMock(return_value={"error": "monitor quota exceeded"})):
            response = await self.client.post(MONITORS, json={"name": "Public", "tag": "api", "url": "https://example.com/health"})
        self.assertEqual(response.status_code, 429)
        self.assertEqual(self.redis.deleted, [])

    async def test_monitor_cache_bypass_and_update_invalidation(self):
        cache_key = monitors.monitor_cache_key(USER_ID, PROJECT_ID, ENVIRONMENT_ID)
        self.redis.data[cache_key] = json.dumps({"stale": True})
        with patch.object(monitors, "get_monitors", AsyncMock(return_value={"fresh": True})) as get_monitors, patch.object(
            monitors, "update_monitor", AsyncMock(return_value={"id": str(MONITOR_ID), "name": "New"})
        ):
            cached = await self.client.get(MONITORS)
            fresh = await self.client.get(MONITORS + "?cache=false")
            updated = await self.client.put(MONITORS + f"/{MONITOR_ID}", json={"name": "New"})
        self.assertEqual(cached.json(), {"stale": True})
        self.assertEqual(fresh.json(), {"fresh": True})
        self.assertEqual(get_monitors.await_count, 1)
        self.assertEqual(updated.status_code, 200)
        self.assertIn(cache_key, self.redis.deleted)
        self.assertIn(monitors.monitor_cache_key(USER_ID, PROJECT_ID, ENVIRONMENT_ID, MONITOR_ID), self.redis.deleted)
        self.assertIn(projects.project_cache_key(USER_ID), self.redis.deleted)
        self.assertIn(projects.project_cache_key(USER_ID, PROJECT_ID), self.redis.deleted)
