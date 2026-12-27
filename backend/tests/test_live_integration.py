"""Opt-in network integration against the real FastAPI app and a disposable Redis."""

import asyncio
import json
import os
import sys
import threading
import types
import unittest
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from unittest.mock import patch
from uuid import UUID

import httpx
import uvicorn


USER_ID = UUID("a13df70c-3654-4790-9978-e6fae6a73d56")
TOKEN = "integration-session-token"


class StubVaultsHandler(BaseHTTPRequestHandler):
    revoked = False

    def do_POST(self):
        self.rfile.read(int(self.headers.get("Content-Length", "0")))
        if self.path == "/api/v1/users/create":
            status, payload = 200, {"ok": True, "user_id": str(USER_ID)}
        elif self.path == "/api/v1/auth/login":
            status, payload = 200, {"token": TOKEN}
        elif self.path == "/api/v1/auth/me":
            status, payload = 200, {} if self.revoked or self.headers.get("token") != TOKEN else {
                "id": str(USER_ID), "username": "integration@example.com"
            }
        elif self.path == "/api/v1/auth/logout":
            self.__class__.revoked = self.headers.get("token") == TOKEN
            status, payload = (200 if self.revoked else 401), {}
        else:
            status, payload = 404, {"detail": "Not found"}
        body = json.dumps(payload).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, *args):
        pass


@unittest.skipUnless(os.getenv("WATCHTOWER_LIVE_API_TESTS") == "1", "requires disposable Redis")
class LiveApiIntegrationTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        whisper_stub = types.ModuleType("faster_whisper")
        whisper_stub.WhisperModel = lambda *_args, **_kwargs: object()
        with patch.dict(sys.modules, {"faster_whisper": whisper_stub}):
            import main

        self.main = main
        StubVaultsHandler.revoked = False
        self.vaults = ThreadingHTTPServer(("127.0.0.1", 0), StubVaultsHandler)
        self.vaults_thread = threading.Thread(target=self.vaults.serve_forever, daemon=True)
        self.vaults_thread.start()
        self.original_auth_url = main.settings.auth_api_url
        main.settings.auth_api_url = f"http://127.0.0.1:{self.vaults.server_port}"

        async def idle_task(*_args):
            await asyncio.Event().wait()

        self.patches = [
            patch.object(main, "WhisperModel", return_value=object()),
            patch.object(main, "site_check", idle_task),
            patch.object(main, "cleanup_status_history", idle_task),
        ]
        for active_patch in self.patches:
            active_patch.start()

        config = uvicorn.Config(main.app, host="127.0.0.1", port=0, lifespan="on", log_level="error", access_log=False)
        self.server = uvicorn.Server(config)
        self.server_task = asyncio.create_task(self.server.serve())
        for _ in range(200):
            if self.server.started:
                break
            if self.server_task.done():
                await self.server_task
                raise RuntimeError("API server stopped during startup")
            await asyncio.sleep(0.05)
        self.assertTrue(self.server.started, "API server did not start")
        port = self.server.servers[0].sockets[0].getsockname()[1]
        self.client = httpx.AsyncClient(base_url=f"http://127.0.0.1:{port}")

    async def asyncTearDown(self):
        await self.client.aclose()
        self.server.should_exit = True
        await asyncio.wait_for(self.server_task, timeout=10)
        for active_patch in reversed(self.patches):
            active_patch.stop()
        self.main.settings.auth_api_url = self.original_auth_url
        await asyncio.to_thread(self.vaults.shutdown)
        self.vaults.server_close()
        self.vaults_thread.join(timeout=2)

    async def test_register_login_project_cache_and_agent_key_lifecycle(self):
        registered = await self.client.post("/api/v1/auth/register", json={
            "username": "integration@example.com", "password": "Strongpass1!",
        })
        self.assertEqual(registered.status_code, 200)
        self.assertTrue(registered.json()["ok"])

        login = await self.client.post("/api/v1/auth/login", json={
            "username": "integration@example.com", "password": "Strongpass1!",
        })
        self.assertEqual(login.status_code, 200)
        self.assertIn("httponly", login.headers["set-cookie"].lower())
        self.assertIn("secure", login.headers["set-cookie"].lower())
        cookie = {"Cookie": f"{self.main.settings.cookie_key}={TOKEN}"}
        self.assertEqual((await self.client.get("/api/v1/auth/me", headers=cookie)).status_code, 200)

        created = await self.client.post("/api/v1/projects", headers=cookie, json={"name": "Integration project"})
        self.assertEqual(created.status_code, 200)
        project_id = created.json()["id"]
        self.assertIn(project_id, (await self.client.get("/api/v1/projects", headers=cookie)).json()["projects"])
        updated = await self.client.put(f"/api/v1/projects/{project_id}", headers=cookie, json={"name": "Renamed project"})
        self.assertEqual(updated.status_code, 200)
        listed = (await self.client.get("/api/v1/projects", headers=cookie)).json()["projects"]
        self.assertEqual(listed[project_id]["name"], "Renamed project")

        key_response = await self.client.post("/api/v1/api-keys", headers=cookie, json={"name": "integration"})
        self.assertEqual(key_response.status_code, 201)
        key = key_response.json()
        self.assertEqual((await self.client.get("/api/v1/agent/monitors", headers={"X-API-Key": key["key"]})).status_code, 200)
        self.assertEqual((await self.client.delete(f"/api/v1/api-keys/{key['id']}", headers=cookie)).status_code, 200)
        self.assertEqual((await self.client.get("/api/v1/agent/monitors", headers={"X-API-Key": key["key"]})).status_code, 401)

        self.assertEqual((await self.client.delete(f"/api/v1/projects/{project_id}", headers=cookie)).status_code, 200)
        self.assertNotIn(project_id, (await self.client.get("/api/v1/projects", headers=cookie)).json()["projects"])
        self.assertEqual((await self.client.post("/api/v1/auth/logout", headers=cookie)).status_code, 200)
        self.assertEqual((await self.client.get("/api/v1/auth/me", headers=cookie)).status_code, 401)
