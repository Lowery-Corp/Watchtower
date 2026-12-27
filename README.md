# Watchtower

Watchtower is a full-stack monitoring dashboard. It provides a React/Vite browser UI, a FastAPI API, project/environment/monitor management, API health endpoints, uptime history, and read-only API-key access for agents.

This repository is actively evolving. `AGENT.md` contains the agent workflow, and `APPSTRUCTURE.md` is the living map of code and runtime boundaries. Read both before making changes and update them when structure or workflow changes.

## Stack

- Frontend: React 19 + Vite 7 + Tailwind Vite integration
- Backend: FastAPI on Python 3.12
- Data services: PostgreSQL/pgvector for projects, environments, monitors, checks, and API-key digests; Redis 7 for cache and rate limits
- Runtime: Docker Compose for local development
- Backend migrations: Alembic

## Environments

| Environment | Web app |
| --- | --- |
| Development | https://dwatchtower.johnmgrubbs.io |
| Production | https://watchtower.johnmgrubbs.io |

## Run locally

Copy or create the local environment files without committing secrets. The repository expects root, backend, and frontend environment configuration; use the corresponding `.env.example` files as templates.

```bash
docker compose up --build
```

On the dev host, Docker's bridge DNS cannot reliably reach the package registries. The local Compose file uses host networking for image build steps, so `docker compose build` works with the host resolver. For a direct image build, pass `--network host`, for example `docker build --network host -t watchtower-frontend ./frontend` or `docker build --network host -t watchtower-backend ./backend`. Runtime containers retain their normal Compose network.

Open:

- Frontend: `http://localhost:5173`
- API: `http://localhost:8000`
- API docs: `http://localhost:8000/docs`
- Health: `http://localhost:8000/api/v1/health`

Local Compose applies migrations before starting the backend. For a manually started backend, or to re-run migrations explicitly:

```bash
docker compose exec backend alembic upgrade head
```

The application database role must own or have `USAGE` and `CREATE` on the `app` schema. The PostgreSQL initialization script creates that schema and role on a fresh volume; for an existing volume, synchronize them from the repository root before starting the backend:

```bash
docker compose up -d postgres
docker compose exec -T postgres /docker-entrypoint-initdb.d/01-create-app-user.sh
```

Set `APP_DB_USER` and `APP_DB_PASSWORD` in the root `.env` for that script. Alembic reuses an existing `app` schema without requiring database-wide `CREATE` privilege from the application role.

The production backend also runs `alembic upgrade head` on every container start before launching Uvicorn. A failed migration stops the container from serving traffic. The deploy workflow performs a migration before rollout as an additional check. The backend loads its speech model during startup; the Compose health check allows five minutes for a cold download, and a named volume keeps the model cached across container replacements.

Stop the stack with `docker compose down`. Persistent local data is held in named Compose volumes; remove volumes only when intentionally resetting local state.

## Development commands

Run these commands from the repository root after installing `backend/requirements.txt` in a Python 3.12 environment and running `npm ci --prefix frontend`:

```bash
# Backend unit and HTTP tests, repository checks, and frontend Node tests
bash tests/run_all.sh

# Frontend production build
npm run build --prefix frontend

# Production frontend image smoke test (requires Docker)
bash tests/test_frontend_image.sh
```

To include desktop, tablet, and mobile browser tests, install the separate Playwright dependency and Chromium, then run the same root-level runner:

```bash
npm ci --prefix frontend/tests/e2e
./frontend/tests/e2e/node_modules/.bin/playwright install chromium
WATCHTOWER_BROWSER_TESTS=1 bash tests/run_all.sh
# Browser suite only
npm test --prefix frontend/tests/e2e
```

To include PostgreSQL retrieval, live API, and browser-to-API integration tests, start disposable PostgreSQL and Redis instances, migrate the test database, then run from the root:

```bash
(cd backend && DATABASE_URL=postgresql+asyncpg://watchtower_test:watchtower_test@127.0.0.1:5432/watchtower_test alembic upgrade head)
WATCHTOWER_DB_TESTS=1 WATCHTOWER_LIVE_API_TESTS=1 WATCHTOWER_BROWSER_TESTS=1 WATCHTOWER_LIVE_BROWSER_TESTS=1 DATABASE_URL=postgresql+asyncpg://watchtower_test:watchtower_test@127.0.0.1:5432/watchtower_test REDIS_URL=redis://127.0.0.1:6379/0 COOKIE_KEY=watchtower_test AUTH_API_URL=http://127.0.0.1:1 FRONTEND_URL=http://127.0.0.1:14173 bash tests/run_all.sh
```

The mocked browser cases cover registration, login/logout failures, navigation, form validation, retries, nested controls, and viewport fit on desktop, tablet, and mobile. Opt-in live browser cases cover registration and project/environment/monitor CRUD through the API. See `tests/README.md` for setup and scope. The deploy workflow runs browser and live API tests on pull requests and main before building images on main.

The frontend uses `VITE_API_URL` and defaults to `http://localhost:8000` in the example configuration. Browser requests use cookie credentials for the authenticated API. The local Compose frontend runs Vite; the production image builds static assets and serves them with Nginx. Its entrypoint reads `VITE_API_URL` at container startup and writes a small browser runtime configuration file.

## Main capabilities

- Browser authentication: register, login, restore session, and logout.
- Projects, environments, and monitors with nested CRUD workflows.
- Monitor status/history collection and uptime pivot views.
- Backend API health, readiness, and liveness endpoints for operational checks.
- Read-only agent monitor/statistics routes protected by API keys.
- Default projects, environments, and monitors are seeded by Alembic for the two existing user IDs. No default API key is seeded; newly created keys are returned once and stored as one-way digests.

The current API route families are assembled in `backend/api/v1/api.py`; frontend service wrappers live under `frontend/src/services/`. Confirm exact request/response shapes in the implementation before adding UI behavior.

## Repository guide

- `AGENT.md` — required workflow and update rules for coding agents.
- `APPSTRUCTURE.md` — top-level, backend, frontend, runtime, documentation, and test map.
- `backend/` — FastAPI app, migrations, repositories, services, background tasks, and backend tests.
- `frontend/` — React/Vite app, feature UI, service wrappers, styles, Node behavior tests, and browser tests.
- `postgres/init/` — database initialization scripts mounted by Compose.
- `docs/agent-api.md` — agent API usage and key safety.
- `docs/security-analysis.md` — security assessment and remediation tracking.
- `frontend/BUILD_FRONTEND.md` — frontend implementation boundaries and handoff workflow.
- `frontend/FEATURES.md` — living frontend feature history.
- `tests/` — root-level test runner, setup guide, and repository checks.

## Living documentation rule

Documentation is part of the implementation, not a final cleanup step. When work changes a command, environment variable, service, route, directory, file ownership, test command, or operational limitation:

1. update the affected living document in the same change;
2. keep examples safe and secret-free;
3. preserve useful history in feature/security logs;
4. remove stale instructions rather than leaving conflicting versions.

Agents should finish by checking `git diff` for the changed files and reporting verification commands and actual results.
