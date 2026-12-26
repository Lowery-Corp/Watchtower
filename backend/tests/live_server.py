"""Disposable API process for the opt-in Playwright browser-to-API check."""

import asyncio
import sys
import threading
import types
from http.server import ThreadingHTTPServer
from pathlib import Path
from unittest.mock import patch

import uvicorn

from test_live_integration import StubVaultsHandler

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))


def main() -> None:
    StubVaultsHandler.revoked = False
    vaults = ThreadingHTTPServer(("127.0.0.1", 0), StubVaultsHandler)
    vaults_thread = threading.Thread(target=vaults.serve_forever, daemon=True)
    vaults_thread.start()

    whisper_stub = types.ModuleType("faster_whisper")
    whisper_stub.WhisperModel = lambda *_args, **_kwargs: object()
    with patch.dict(sys.modules, {"faster_whisper": whisper_stub}):
        import main as app_module
        from repositories import monitors as monitor_repository

    app_module.settings.auth_api_url = f"http://127.0.0.1:{vaults.server_port}"

    async def idle_task(*_args):
        await asyncio.Event().wait()

    async def local_status_check(user_id, project_id, environment_id, monitor_id):
        """Record a deterministic check without contacting an external endpoint."""
        return await monitor_repository.update_monitor_uptime(
            user_id, project_id, environment_id, monitor_id, True,
        )

    try:
        with (
            patch.object(app_module, "WhisperModel", return_value=object()),
            patch.object(app_module, "site_check", idle_task),
            patch.object(app_module, "cleanup_status_history", idle_task),
            patch.object(monitor_repository, "run_status_check", local_status_check),
        ):
            uvicorn.run(app_module.app, host="127.0.0.1", port=18080, log_level="warning")
    finally:
        vaults.shutdown()
        vaults.server_close()
        vaults_thread.join(timeout=2)


if __name__ == "__main__":
    main()
