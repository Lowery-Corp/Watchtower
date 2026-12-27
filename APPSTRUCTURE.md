# Watchtower application structure

This is a living map of the repository. Read it before adding files, and update it in the same change whenever directories, runtime services, API areas, frontend feature boundaries, or development workflows change.

## Top level

```text
Watchtower/
├── AGENT.md                 # Agent workflow and handoff rules
├── APPSTRUCTURE.md          # This living architecture and file map
├── README.md                # Project overview, setup, commands, and links
├── docker-compose.yaml      # Local frontend/backend/Postgres/Redis runtime
├── .env                     # Local Compose secrets; never commit or document values
├── backend/                 # FastAPI application and backend tests
├── frontend/                # React/Vite application and frontend contract tests
├── postgres/init/           # PostgreSQL initialization scripts mounted by Compose
├── docs/                    # API and security documentation
├── tests/                   # Root test runner, setup guide, and repository checks
└── .github/workflows/       # Deployment automation
```

Ignored/generated content includes `frontend/node_modules/`, `frontend/dist/`, Python `__pycache__/`, and local environment files. Do not edit generated output as the source of truth.

## Runtime architecture

```text
Browser
  │
  ▼
React frontend :5173  ──JSON + cookie credentials──▶  FastAPI :8000
                                                           │
                                      ┌────────────────────┼────────────────────┐
                                      ▼                    ▼                    ▼
                                  PostgreSQL            Redis             monitored URLs
```

`docker-compose.yaml` starts four services: `frontend`, `backend`, `postgres`, and `db-cache` (Redis). Local Compose applies Alembic migrations before starting the backend. Alembic seeds monitoring defaults on migration; SQLAlchemy persists CRUD, check history, and API-key digests in PostgreSQL. Backend startup connects to Redis, loads the speech model, and starts bounded parallel monitor checks and cleanup tasks. Compose gives a cold model download five minutes to finish and persists the model cache in a named volume across backend container replacements. The backend mounts `backend/` into the container for reload-oriented local development; the frontend uses the Dockerfile's Vite development stage, mounts `frontend/`, and keeps dependencies in a named volume. The production Dockerfile stage builds static assets and serves them with Nginx; `VITE_API_URL` is written to a browser runtime configuration file when the container starts.

## Backend map

```text
backend/
├── main.py                  # FastAPI app, middleware, lifespan/background tasks
├── requirements.txt         # Pinned Python dependencies
├── Dockerfile               # Backend image
├── start.sh                 # Production migration gate and Uvicorn startup
├── alembic.ini              # Migration configuration
├── alembic/                 # Migration environment, versions, and immutable seed data
├── api/v1/
│   ├── api.py               # Router assembly
│   └── endpoints/           # auth, health, projects, environments, monitors, API keys, agent
├── auth/                    # Cookie/API-key authentication dependencies
├── cache/                   # Redis client, cache keys, invalidation, cache helpers
├── core/                    # Settings and retry utilities
├── db/                      # Async sessions and ORM-to-Pydantic serialization
├── httpxC/                  # Shared outbound HTTP client
├── middleware/              # Request middleware such as request IDs
├── models/                  # Persistence/domain models
├── repositories/            # Data access and external-auth integration
├── schemas/                 # Pydantic request/response schemas
├── security/                # One-way API-key cryptographic protection
├── services/                # Monitoring security/statistics/rate-limit logic
├── tasks/                   # Periodic monitor and status-history work
└── tests/                   # Backend unit and HTTP contract tests
```

API routes are mounted below `/api/v1`. Resource nesting is projects → environments → monitors. Agent read routes and API-key management are separate from the browser resource routes; see `docs/agent-api.md` for the external agent contract.

## Frontend map

```text
frontend/
├── index.html               # Vite document entry
├── package.json             # Scripts and dependencies
├── vite.config.js           # Vite configuration
├── Dockerfile               # Vite development and static Nginx production stages
├── nginx.conf               # Production SPA and static asset serving
├── docker-entrypoint.d/     # Writes production browser runtime configuration
├── public/runtime-config.js # Development fallback runtime configuration
├── .env.example             # VITE_API_URL template
├── BUILD_FRONTEND.md        # Frontend-only implementation workflow
├── FEATURES.md              # Living frontend feature handoff log
├── APP_STRUCTURE_BLUEPRINT.md # Earlier frontend-specific structure reference
├── src/
│   ├── main.jsx             # React bootstrap and stylesheet imports
│   ├── App.jsx              # Session restoration, navigation, composition
│   ├── pages/               # Auth, overview, projects, environments, and monitors
│   ├── layouts/             # Authenticated dashboard and auth page shells
│   ├── components/           # Feature UI: auth, projects, environments, monitors, overview
│   ├── hooks/               # Reusable data loading/polling behavior
│   ├── services/            # API client and domain request wrappers
│   ├── styles/              # Domain/chrome stylesheets
│   ├── index.css            # Global styles and tokens
│   └── signal-room.css      # Immersive dashboard/visual treatment styles
└── tests/                   # Node behavior/contract tests and Playwright browser flows
```

Browser routes use the History API: `/`, `/projects`, `/projects/:project_id`, `/projects/:project_id/environments/:environment_id`, `/projects/:project_id/environments/:environment_id/monitors/:monitor_id`. Keep browser API calls in `src/services/`, and include credentials for cookie-authenticated requests.

## Documentation and tests

- `docs/agent-api.md`: API-key creation and read-only agent endpoints.
- `docs/security-analysis.md`: security review and remediation findings; update when security-sensitive behavior changes.
- `frontend/BUILD_FRONTEND.md`: scope and workflow for frontend-only work.
- `frontend/FEATURES.md`: chronological frontend feature handoff.
- `tests/test_compose_security.py`: Compose security assertions.
- `tests/test_reproducible_builds.py`: image/build reproducibility assertions.
- `tests/run_all.sh`: root-level runner for backend, repository, and frontend Node tests; set `WATCHTOWER_BROWSER_TESTS=1` to include Playwright.
- `tests/test_backend_startup.py`: production migration-before-server startup checks.
- `tests/test_frontend_image.sh`: Docker smoke test for the production static frontend image.
- `tests/README.md`: root-level test setup and browser test commands.
- `backend/tests/`: backend unit and FastAPI HTTP contract tests, plus opt-in PostgreSQL retrieval, live API, and Playwright API fixture tests against disposable services.
- `frontend/tests/`: Node behavior/contract tests and `e2e/` Playwright browser flows at desktop, tablet, and mobile sizes. The browser suite covers auth, validation, retries, navigation, nested controls, and uncaught runtime errors; opt-in desktop cases use the real API for registration and resource CRUD.

From the repository root, run `bash tests/run_all.sh` for the local suite, `WATCHTOWER_BROWSER_TESTS=1 bash tests/run_all.sh` for all tests including mocked browser flows, or `npm test --prefix frontend/tests/e2e` for browser flows alone after installing Playwright and Chromium. With migrated disposable PostgreSQL and Redis running, set `WATCHTOWER_DB_TESTS=1`, `WATCHTOWER_LIVE_API_TESTS=1`, and the service URLs to include database and live API tests; set `WATCHTOWER_LIVE_BROWSER_TESTS=1` and `FRONTEND_URL=http://127.0.0.1:14173` with browser tests to exercise the real frontend-to-backend path. The deploy workflow validates those paths, the frontend build, and the production image on pull requests and main before image builds on main.

## Maintenance rule

This file is not a historical snapshot. If an agent adds, removes, renames, or repurposes a directory/file, service, route family, test suite, or required command, update this map before handoff. Prefer short factual entries over speculative plans.
