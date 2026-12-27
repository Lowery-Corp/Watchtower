import re
import textwrap
import unittest
from pathlib import Path


REPO_ROOT = Path(__file__).resolve().parents[1]


def service_block(compose: str, service: str) -> str:
    match = re.search(
        rf"(?ms)^  {re.escape(service)}:\n(?P<body>.*?)(?=^  [A-Za-z0-9_-]+:\n|^volumes:\n|\Z)",
        compose,
    )
    if match is None:
        raise AssertionError(f"service {service!r} not found")
    return match.group("body")


class ComposeSecurityTests(unittest.TestCase):
    def test_development_database_and_cache_ports_are_loopback_only(self) -> None:
        compose = (REPO_ROOT / "docker-compose.yaml").read_text()

        self.assertIn('"127.0.0.1:${POSTGRES_PORT:-5432}:5432"', service_block(compose, "postgres"))
        self.assertIn('"127.0.0.1:${REDIS_PORT:-6379}:6379"', service_block(compose, "db-cache"))

    def test_production_database_and_cache_have_no_published_ports(self) -> None:
        workflow = (REPO_ROOT / ".github/workflows/deploy.yml").read_text()
        production_compose = textwrap.dedent(
            workflow.split("cat > docker-compose.deploy.yml <<'COMPOSE'", 1)[1].split("\n          COMPOSE", 1)[0]
        )

        self.assertNotIn("ports:", service_block(production_compose, "postgres"))
        self.assertNotIn("ports:", service_block(production_compose, "db-cache"))


if __name__ == "__main__":
    unittest.main()
