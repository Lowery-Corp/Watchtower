"""Alembic must migrate with a schema owner that cannot create databases or schemas."""

import asyncio
import os
from pathlib import Path
import secrets
import subprocess
import sys
import unittest

import asyncpg
from sqlalchemy.engine import make_url


BACKEND = Path(__file__).resolve().parents[1]


@unittest.skipUnless(os.getenv("WATCHTOWER_DB_TESTS") == "1", "requires disposable PostgreSQL")
class MigrationPermissionsTests(unittest.TestCase):
    def test_existing_app_schema_migrates_without_database_create_privilege(self):
        asyncio.run(self._run_test())

    async def _run_test(self):
        admin_url = make_url(os.environ["DATABASE_URL"])
        admin_dsn = admin_url.render_as_string(hide_password=False).replace("postgresql+asyncpg://", "postgresql://", 1)
        admin = await asyncpg.connect(admin_dsn)
        suffix = secrets.token_hex(6)
        database = f"watchtower_migration_test_{suffix}"
        role = f"watchtower_migration_role_{suffix}"
        password = secrets.token_hex(16)
        role_created = database_created = False
        try:
            if not await admin.fetchval("SELECT rolsuper OR rolcreaterole AND rolcreatedb FROM pg_roles WHERE rolname = current_user"):
                self.skipTest("database role cannot create a disposable database and role")

            await admin.execute(f"CREATE ROLE {role} LOGIN PASSWORD '{password}'")
            role_created = True
            await admin.execute(f"CREATE DATABASE {database}")
            database_created = True
            setup = await asyncpg.connect(
                admin_url.set(database=database).render_as_string(hide_password=False).replace(
                    "postgresql+asyncpg://", "postgresql://", 1
                )
            )
            try:
                await setup.execute(f"CREATE SCHEMA app AUTHORIZATION {role}")
                self.assertFalse(await setup.fetchval(
                    "SELECT has_database_privilege($1, current_database(), 'CREATE')", role
                ))
            finally:
                await setup.close()

            app_url = admin_url.set(username=role, password=password, database=database)
            result = subprocess.run(
                [sys.executable, "-m", "alembic", "upgrade", "head"],
                cwd=BACKEND,
                env={**os.environ, "DATABASE_URL": app_url.render_as_string(hide_password=False)},
                capture_output=True,
                text=True,
                timeout=60,
                check=False,
            )
            self.assertEqual(result.returncode, 0, result.stderr.replace(password, "<redacted>"))

            app = await asyncpg.connect(
                app_url.render_as_string(hide_password=False).replace("postgresql+asyncpg://", "postgresql://", 1)
            )
            try:
                self.assertEqual(await app.fetchval("SELECT count(*) FROM app.projects"), 8)
                self.assertEqual(await app.fetchval("SELECT version_num FROM app.alembic_version"), "2c71e5a12c03")
            finally:
                await app.close()
        finally:
            if database_created:
                await admin.execute(f"DROP DATABASE {database} WITH (FORCE)")
            if role_created:
                await admin.execute(f"DROP ROLE {role}")
            await admin.close()
