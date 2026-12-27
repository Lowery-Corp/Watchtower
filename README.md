# Watchtower

Watchtower is a full-stack monitoring dashboard. It provides a React/Vite browser UI, a FastAPI API, project/environment/monitor management, health views, uptime history, and read-only API-key access for agents.

This repository is actively evolving. `AGENT.md` contains the agent workflow, and `APPSTRUCTURE.md` is the living map of code and runtime boundaries. Read both before making changes and update them when structure or workflow changes.

## Stack

- Frontend: React 19 + Vite 7 + Tailwind Vite integration
- Backend: FastAPI on Python 3.12
- Data services: PostgreSQL/pgvector and Redis 7
- Runtime: Docker Compose for local development
- Backend migrations: Alembic

## Run locally

Copy or create the local environment files without committing secrets. The repository expects root, backend, and frontend environment configuration; use the corresponding `.env.example` files as templates.

```bash
docker compose up --build
```

Open:

- Frontend: `http://localhost:5173`
- API: `http://localhost:8000`
- API docs: `http://localhost:8000/docs`
- Health: `http://localhost:8000/api/v1/health`

Apply migrations when needed:

```bash
docker compose exec backend alembic upgrade head
```

Stop the stack with `docker compose down`. Persistent local data is held in named Compose volumes; remove volumes only when intentionally resetting local state.

## Development commands

```bash
# Frontend build
cd frontend && npm run build

# Backend tests (prepared Python environment/container)
python -m pytest backend/tests

# Repository-level tests
python -m pytest tests
```

The frontend uses `VITE_API_URL` and defaults to `http://localhost:8000` in the example configuration. Browser requests use cookie credentials for the authenticated API.

## Main capabilities

- Browser authentication: register, login, restore session, and logout.
- Projects, environments, and monitors with nested CRUD workflows.
- Monitor status/history collection and uptime pivot views.
- API health, readiness, and liveness views.
- Read-only agent monitor/statistics routes protected by API keys.

The current API route families are assembled in `backend/api/v1/api.py`; frontend service wrappers live under `frontend/src/services/`. Confirm exact request/response shapes in the implementation before adding UI behavior.

## Repository guide

- `AGENT.md` — required workflow and update rules for coding agents.
- `APPSTRUCTURE.md` — top-level, backend, frontend, runtime, documentation, and test map.
- `backend/` — FastAPI app, migrations, repositories, services, background tasks, and backend tests.
- `frontend/` — React/Vite app, feature UI, service wrappers, styles, and frontend contract tests.
- `postgres/init/` — database initialization scripts mounted by Compose.
- `docs/agent-api.md` — agent API usage and key safety.
- `docs/security-analysis.md` — security assessment and remediation tracking.
- `frontend/BUILD_FRONTEND.md` — frontend implementation boundaries and handoff workflow.
- `frontend/FEATURES.md` — living frontend feature history.
- `tests/` — repository-level Compose and reproducible-build checks.

## Living documentation rule

Documentation is part of the implementation, not a final cleanup step. When work changes a command, environment variable, service, route, directory, file ownership, test command, or operational limitation:

1. update the affected living document in the same change;
2. keep examples safe and secret-free;
3. preserve useful history in feature/security logs;
4. remove stale instructions rather than leaving conflicting versions.

Agents should finish by checking `git diff` for the changed files and reporting verification commands and actual results.
