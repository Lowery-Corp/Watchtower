"""PostgreSQL integration checks for migrated defaults and persistent records."""

import os
import unittest
from unittest.mock import AsyncMock, patch
from uuid import UUID, uuid4

from sqlalchemy import delete, func, select

from db.session import AsyncSessionLocal
from models.api_key import ApiKey
from models.monitoring import Environment, Monitor, Project
from repositories.api_keys import authenticate_api_key, create_api_key, list_api_keys, revoke_api_key
from repositories.environments import create_environment, get_environments_by_project
from repositories.monitors import create_monitor, get_monitors, update_monitor_uptime
from repositories.projects import create_project, delete_project, get_projects, update_project
from schemas.environments import CreateEnvironmentRequest
from schemas.monitors import CreateMonitorRequest
from schemas.projects import CreateProjectRequest, UpdateProjectRequest


FIRST_USER = UUID("2e5ab28a-4ddf-48a1-ad0a-ace98ef64832")
SECOND_USER = UUID("4ddf7e3a-f995-4358-b3db-4543d4eaa3d0")
SCRAPPY_PROJECT = UUID("bd9d7c59-2b12-4fd3-a924-09a539db9088")
SCRAPPY_PRODUCTION = UUID("14b79c61-69ac-4d7b-8d20-8418c5efca09")
SCRAPPY_FRONTEND = UUID("c108f550-64a9-4030-b01d-a5f6d3a73849")


@unittest.skipUnless(os.getenv("WATCHTOWER_DB_TESTS") == "1", "requires migrated disposable PostgreSQL")
class DatabaseRetrievalTests(unittest.IsolatedAsyncioTestCase):
    async def test_seeded_rows_and_tenant_scoped_nested_retrieval(self):
        async with AsyncSessionLocal() as session:
            owners = [FIRST_USER, SECOND_USER]
            self.assertEqual(await session.scalar(select(func.count()).select_from(Project).where(Project.user_id.in_(owners))), 8)
            self.assertEqual(await session.scalar(select(func.count()).select_from(Environment).where(Environment.user_id.in_(owners))), 16)
            self.assertEqual(await session.scalar(select(func.count()).select_from(Monitor).where(Monitor.user_id.in_(owners))), 32)
            self.assertEqual(await session.scalar(
                select(func.count()).select_from(ApiKey).where(ApiKey.user_id == FIRST_USER)
            ), 0)

        first = await get_projects(FIRST_USER)
        second = await get_projects(SECOND_USER)
        self.assertEqual(len(first["projects"]), 4)
        self.assertEqual(len(second["projects"]), 4)
        self.assertEqual(first["projects"][SCRAPPY_PROJECT]["name"], "Scrappy RAG")
        self.assertEqual(second["projects"][SCRAPPY_PROJECT]["name"], "Scrappy RAG")
        self.assertEqual(len(first["projects"][SCRAPPY_PROJECT]["environments"]), 2)
        self.assertEqual(len(first["projects"][SCRAPPY_PROJECT]["environments"][SCRAPPY_PRODUCTION]["monitors"]), 4)
        self.assertEqual((await get_environments_by_project(FIRST_USER, SCRAPPY_PROJECT, SCRAPPY_PRODUCTION))["name"], "Productions")
        monitor = await get_monitors(FIRST_USER, SCRAPPY_PROJECT, SCRAPPY_PRODUCTION, SCRAPPY_FRONTEND)
        self.assertEqual(monitor["tag"], "scrappy")
        self.assertIsNone(monitor["status"])
        self.assertEqual(monitor["status_history"], [])
        self.assertEqual(await get_projects(uuid4()), {"projects": {}})

    async def test_created_records_survive_new_sessions_and_history_is_retrieved(self):
        user_id = uuid4()
        project_id = None
        try:
            project = await create_project(CreateProjectRequest(name="Persistent"), user_id)
            project_id = project["id"]
            environment = await create_environment(CreateEnvironmentRequest(name="Production"), project_id, user_id)
            environment_id = environment["id"]
            with patch("repositories.monitors.run_status_check", AsyncMock(return_value=False)):
                monitor = await create_monitor(
                    CreateMonitorRequest(name="API", tag="api", url="https://example.com/health"),
                    project_id, environment_id, user_id,
                )
            monitor_id = monitor["id"]
            self.assertTrue(await update_monitor_uptime(user_id, project_id, environment_id, monitor_id, True))
            detail = await get_projects(user_id, project_id)
            self.assertEqual(detail["environments"][environment_id]["monitors"][monitor_id]["status"], True)
            self.assertEqual(len(detail["environments"][environment_id]["monitors"][monitor_id]["status_history"]), 1)
            self.assertEqual((await get_monitors(user_id, project_id, environment_id, monitor_id))["status_history"][0]["status"], True)
            await update_project(UpdateProjectRequest(name="Renamed"), project_id, user_id)
            self.assertEqual((await get_projects(user_id, project_id))["name"], "Renamed")
            self.assertEqual(await get_projects(uuid4(), project_id), {})
        finally:
            if project_id is not None:
                await delete_project(project_id, user_id)

    async def test_api_key_is_stored_as_digest_and_revocation_survives_retrieval(self):
        user_id = uuid4()
        try:
            record, plaintext = await create_api_key(user_id=user_id, name="integration", expires_at=None)
            self.assertTrue(plaintext.startswith("wtk_v1_"))
            async with AsyncSessionLocal() as session:
                stored = await session.get(ApiKey, record["id"])
                self.assertIsNotNone(stored)
                self.assertNotEqual(stored.key_digest, plaintext.encode())
                self.assertFalse(hasattr(stored, "key"))
            self.assertEqual(len(await list_api_keys(user_id=user_id)), 1)
            self.assertEqual((await authenticate_api_key(plaintext))["user_id"], user_id)
            await revoke_api_key(user_id=user_id, key_id=record["id"])
            self.assertIsNone(await authenticate_api_key(plaintext))
        finally:
            async with AsyncSessionLocal.begin() as session:
                await session.execute(delete(ApiKey).where(ApiKey.user_id == user_id))
