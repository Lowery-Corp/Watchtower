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
├── tests/                   # Repository-level Compose/build/security tests
└── .github/workflows/       # Deployment automation
```

Ignored/generated content includes `frontend/node_modules/`, `frontend/dist/`, Python `__pycache__/`, and local environment files. Do not edit generated output as the source of truth.

## Runtime architecture

```text
Browser
  │
  ▼
React/Vite frontend :5173  ──JSON + cookie credentials──▶  FastAPI :8000
                                                           │
                                      ┌────────────────────┼────────────────────┐
                                      ▼                    ▼                    ▼
                                  PostgreSQL            Redis             monitored URLs
```

`docker-compose.yaml` starts four services: `frontend`, `backend`, `postgres`, and `db-cache` (Redis). Backend startup connects to Redis and starts background monitor/check cleanup tasks. The backend mounts `backend/` into the container for reload-oriented local development; the frontend mounts `frontend/` and keeps dependencies in a named volume.

## Backend map

```text
backend/
├── main.py                  # FastAPI app, middleware, lifespan/background tasks
├── requirements.txt         # Pinned Python dependencies
├── Dockerfile               # Backend image
├── alembic.ini              # Migration configuration
├── alembic/                 # Migration environment and versions
├── api/v1/
│   ├── api.py               # Router assembly
│   └── endpoints/           # auth, health, projects, environments, monitors, API keys, agent
├── auth/                    # Cookie/API-key authentication dependencies
├── cache/                   # Redis client, cache dependencies, cache helpers
├── core/                    # Settings and retry utilities
├── db/                      # Database/session abstractions and current persistence wiring
├── httpxC/                  # Shared outbound HTTP client
├── middleware/              # Request middleware such as request IDs
├── models/                  # Persistence/domain models
├── repositories/            # Data access and external-auth integration
├── schemas/                 # Pydantic request/response schemas
├── services/                # Monitoring security/statistics/rate-limit logic
├── tasks/                   # Periodic monitor and status-history work
└── tests/                   # Backend unit/contract tests
```

API routes are mounted below `/api/v1`. Resource nesting is projects → environments → monitors. Agent read routes and API-key management are separate from the browser resource routes; see `docs/agent-api.md` for the external agent contract.

## Frontend map

```text
frontend/
├── index.html               # Vite document entry
├── package.json             # Scripts and dependencies
├── vite.config.js           # Vite configuration
├── Dockerfile               # Local frontend container
├── .env.example             # VITE_API_URL template
├── BUILD_FRONTEND.md        # Frontend-only implementation workflow
├── FEATURES.md              # Living frontend feature handoff log
├── APP_STRUCTURE_BLUEPRINT.md # Earlier frontend-specific structure reference
├── src/
│   ├── main.jsx             # React bootstrap and stylesheet imports
│   ├── App.jsx              # Session restoration, navigation, composition
│   ├── pages/               # Auth, overview, projects, environments, monitors, health screens
│   ├── layouts/             # Authenticated dashboard and auth page shells
│   ├── components/           # Feature UI: auth, projects, environments, monitors, health, overview
│   ├── hooks/               # Reusable data loading/polling behavior
│   ├── services/            # API client and domain request wrappers
│   ├── styles/              # Domain/chrome stylesheets
│   ├── index.css            # Global styles and tokens
│   └── signal-room.css      # Immersive dashboard/visual treatment styles
└── tests/                   # Node contract tests for visual/UI behavior
```

Browser routes use the History API: `/`, `/projects`, `/projects/:project_id`, `/projects/:project_id/environments/:environment_id`, `/projects/:project_id/environments/:environment_id/monitors/:monitor_id`, and `/health`. Keep browser API calls in `src/services/`, and include credentials for cookie-authenticated requests.

## Documentation and tests

- `docs/agent-api.md`: API-key creation and read-only agent endpoints.
- `docs/security-analysis.md`: security review and remediation findings; update when security-sensitive behavior changes.
- `frontend/BUILD_FRONTEND.md`: scope and workflow for frontend-only work.
- `frontend/FEATURES.md`: chronological frontend feature handoff.
- `tests/test_compose_security.py`: Compose security assertions.
- `tests/test_reproducible_builds.py`: image/build reproducibility assertions.
- `backend/tests/`: backend behavior tests.
- `frontend/tests/`: frontend contract tests executed with the repository's Node tooling.

## Maintenance rule

This file is not a historical snapshot. If an agent adds, removes, renames, or repurposes a directory/file, service, route family, test suite, or required command, update this map before handoff. Prefer short factual entries over speculative plans.
