"""Production startup must migrate successfully before serving requests."""

import os
import subprocess
import tempfile
import unittest
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]


class BackendStartupTests(unittest.TestCase):
    def test_image_uses_migrating_startup_script(self):
        dockerfile = (ROOT / "backend/Dockerfile").read_text()
        self.assertIn('CMD ["sh", "/app/start.sh"]', dockerfile)
        workflow = (ROOT / ".github/workflows/deploy.yml").read_text()
        production_compose = workflow.split("cat > docker-compose.deploy.yml <<'COMPOSE'", 1)[1].split("\n          COMPOSE", 1)[0]
        self.assertIn('command: ["sh", "/app/start.sh"]', production_compose)

    def test_startup_runs_migration_first_and_stops_on_failure(self):
        with tempfile.TemporaryDirectory() as directory:
            bin_dir = Path(directory)
            (bin_dir / "alembic").write_text(
                '#!/bin/sh\nprintf "migration\\n" >> "$WATCHTOWER_STARTUP_LOG"\n'
                'if [ "${WATCHTOWER_FAIL_MIGRATION:-0}" = 1 ]; then exit 17; fi\n'
            )
            (bin_dir / "python").write_text(
                '#!/bin/sh\nprintf "server\\n" >> "$WATCHTOWER_STARTUP_LOG"\n'
            )
            for command in ("alembic", "python"):
                (bin_dir / command).chmod(0o755)

            log = bin_dir / "startup.log"
            environment = {
                **os.environ,
                "PATH": f"{bin_dir}:{os.environ['PATH']}",
                "WATCHTOWER_STARTUP_LOG": str(log),
            }
            command = ["sh", str(ROOT / "backend/start.sh")]
            success = subprocess.run(command, env=environment, capture_output=True, text=True, check=False)
            self.assertEqual(success.returncode, 0, success.stderr)
            self.assertEqual(log.read_text().splitlines(), ["migration", "server"])

            log.unlink()
            failed = subprocess.run(
                command, env={**environment, "WATCHTOWER_FAIL_MIGRATION": "1"},
                capture_output=True, text=True, check=False,
            )
            self.assertEqual(failed.returncode, 17)
            self.assertEqual(log.read_text().splitlines(), ["migration"])
