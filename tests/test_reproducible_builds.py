import re
import textwrap
import unittest
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[1]

class ReproducibleBuildTests(unittest.TestCase):
    def test_frontend_uses_lockfile_install(self) -> None:
        dockerfile = (REPO_ROOT / "frontend/Dockerfile").read_text()
        self.assertIn("package-lock.json", dockerfile)
        self.assertIn("RUN npm ci", dockerfile)
        self.assertNotIn("RUN npm install", dockerfile)

    def test_production_frontend_serves_static_build(self) -> None:
        dockerfile = (REPO_ROOT / "frontend/Dockerfile").read_text()
        compose = (REPO_ROOT / "docker-compose.yaml").read_text()
        self.assertIn("FROM development AS build", dockerfile)
        self.assertIn("RUN npm run build", dockerfile)
        self.assertIn("COPY --from=build /app/dist", dockerfile)
        self.assertIn("FROM nginx:stable-alpine@sha256:", dockerfile)
        self.assertIn("target: development", compose)
        self.assertNotIn('CMD ["npm", "run", "dev"', dockerfile)

    def test_runtime_images_are_digest_pinned(self) -> None:
        for path in (REPO_ROOT / "backend/Dockerfile", REPO_ROOT / "frontend/Dockerfile"):
            dockerfile = path.read_text()
            self.assertTrue(any(line.startswith("FROM ") and "@sha256:" in line and len(line.rsplit("@sha256:", 1)[1]) == 64 for line in dockerfile.splitlines()), path.name)

    def test_development_and_production_images_are_digest_pinned(self) -> None:
        development = (REPO_ROOT / "docker-compose.yaml").read_text()
        workflow = (REPO_ROOT / ".github/workflows/deploy.yml").read_text()
        production = textwrap.dedent(workflow.split("cat > docker-compose.deploy.yml <<'COMPOSE'", 1)[1].split("\n          COMPOSE", 1)[0])
        for compose in (development, production):
            self.assertRegex(compose, r"image: redis:7-alpine@sha256:[0-9a-f]{64}")
            self.assertRegex(compose, r"image: pgvector/pgvector:pg17@sha256:[0-9a-f]{64}")

    def test_deployment_consumes_build_digests(self) -> None:
        workflow = (REPO_ROOT / ".github/workflows/deploy.yml").read_text()
        self.assertIn("outputs:", workflow)
        self.assertIn("steps.backend.outputs.digest", workflow)
        self.assertIn("steps.frontend.outputs.digest", workflow)
        self.assertIn("@${{ needs.build-images.outputs.backend_digest }}", workflow)
        self.assertIn("@${{ needs.build-images.outputs.frontend_digest }}", workflow)
        self.assertNotIn('IMAGE_TAG: ${{ github.sha }}', workflow)

if __name__ == "__main__":
    unittest.main()
