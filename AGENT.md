# Watchtower agent instructions

This file is the repository-local handoff for coding agents. Read it before changing code. It is intentionally living documentation: after every substantive change, update this file, `README.md`, or `APPSTRUCTURE.md` when the change affects commands, architecture, ownership, configuration, routes, or file placement. Keep descriptions factual and remove stale guidance instead of adding duplicate notes.

## Repository location and boundaries

- Repository: `/srv/projects/personal/Watchtower` on `vm-work-dev-db`.
- Web app environments: development at `https://dwatchtower.johnmgrubbs.io`; production at `https://watchtower.johnmgrubbs.io`.
- Work from the repository root. Do not assume `/srv/projects` exists on the local Hermes host; use SSH for dev-server work.
- Root services: React/Vite frontend, FastAPI backend, PostgreSQL/pgvector, and Redis, orchestrated by `docker-compose.yaml`.
- Treat `.env` files and credentials as secret. Never print, commit, or copy their values into documentation.
- Avoid resetting or cleaning unrelated work. Check `git status` first; this checkout may contain active changes from other agents.

## Before editing

1. Read this file, `README.md`, and `APPSTRUCTURE.md`.
2. Inspect the relevant existing code, tests, and feature handoff files.
3. Confirm the API contract in the backend implementation and, when relevant, `docs/agent-api.md` and the frontend feature docs.
4. Identify the narrowest files that need to change. Preserve unrelated user work.

## Working conventions

- Backend code lives under `backend/`; frontend code under `frontend/`.
- Keep HTTP calls in frontend service modules, reusable behavior in hooks, route-level composition in pages, and shared chrome in layouts/components.
- Backend request routing belongs in `backend/api/v1/endpoints/`; schemas, repositories, services, and infrastructure stay in their corresponding packages.
- Use existing naming and response shapes. Do not invent endpoints or fields when the current API does not support them.
- Keep secrets out of source, logs, tests, screenshots, and docs.
- Update `frontend/FEATURES.md` for completed frontend features and note API endpoints, assumptions, and follow-up work.
- Update `docs/agent-api.md` when agent-facing endpoints or authentication behavior changes.
- Update living root docs when structure, commands, runtime behavior, or workflow changes.

## Common commands

Run from the repository root unless noted:

```bash
docker compose up --build
docker compose exec backend alembic upgrade head
docker compose down
```

Test suite and frontend build:

```bash
bash tests/run_all.sh
npm run build --prefix frontend
```

Browser suite after installing the test-only Playwright dependency and Chromium:

```bash
npm ci --prefix frontend/tests/e2e
./frontend/tests/e2e/node_modules/.bin/playwright install chromium
WATCHTOWER_BROWSER_TESTS=1 bash tests/run_all.sh
# Browser suite only
npm test --prefix frontend/tests/e2e
```

The runner uses Python `unittest` for backend and repository tests, and Node's test runner for frontend behavior tests. The Playwright suite checks mocked authentication, navigation, validation, error recovery, and responsive nested controls on desktop, tablet, and mobile; it also fails on uncaught browser errors. Migrate disposable PostgreSQL and set `WATCHTOWER_DB_TESTS=1` for retrieval tests; add `WATCHTOWER_LIVE_API_TESTS=1` with disposable Redis for the real API path, and `WATCHTOWER_LIVE_BROWSER_TESTS=1` with `WATCHTOWER_BROWSER_TESTS=1` for real API registration and resource CRUD browser flows. See `tests/README.md` for setup. The deploy workflow runs these paths on pull requests and main before image builds on main.

The compose services expose the frontend at `http://localhost:5173` and API at `http://localhost:8000`. Local Compose migrates before starting Uvicorn; production uses `backend/start.sh` to migrate on each container start and exits if migration fails. The frontend development stage uses Vite; the production stage serves built assets with Nginx and reads `VITE_API_URL` at container startup. The API health endpoint is `/api/v1/health`; readiness and liveness are `/api/v1/health/ready` and `/api/v1/health/live`.

## Verification and handoff

Run the narrowest relevant tests plus a build or runtime check when practical. Report actual command output, not assumptions. Before handoff:

- inspect `git diff -- <changed files>`;
- confirm no secrets or generated dependency directories were added;
- update the living docs affected by the work;
- record important limitations or follow-up work in the relevant feature/security doc.

When adding a new top-level directory, service, workflow, or recurring command, document it in `README.md` and `APPSTRUCTURE.md`. When moving files, update the directory map and any links in the same change.
