# Watchtower test system

Run all local unit, HTTP contract, repository, and frontend behavior tests from the repository root:

```bash
bash tests/run_all.sh
```

The repository checks include a production backend startup test: migrations must finish before Uvicorn starts, and a migration failure must stop startup.

The Python environment needs `backend/requirements.txt` plus `unittest` from the standard library. Install frontend dependencies from the repository root with `npm ci --prefix frontend`. Most backend HTTP tests use an in-memory Redis fake and patched repositories, so they do not start the application lifespan or download a speech model.

For database retrieval and live API tests, start disposable PostgreSQL and Redis instances, migrate the database, then run from the repository root:

```bash
(cd backend && DATABASE_URL=postgresql+asyncpg://watchtower_test:watchtower_test@127.0.0.1:5432/watchtower_test alembic upgrade head)
WATCHTOWER_DB_TESTS=1 WATCHTOWER_LIVE_API_TESTS=1 DATABASE_URL=postgresql+asyncpg://watchtower_test:watchtower_test@127.0.0.1:5432/watchtower_test REDIS_URL=redis://127.0.0.1:6379/0 COOKIE_KEY=watchtower_test AUTH_API_URL=http://127.0.0.1:1 bash tests/run_all.sh
```

The database tests verify all seeded rows and nested retrieval for both users, plus persisted CRUD, check history, and API-key digests. The live test starts Uvicorn against the disposable PostgreSQL and Redis instances and a local Vaults stub. It checks registration, login, project CRUD and cache invalidation, API-key creation/revocation, agent authorization, and logout. Keep Redis disposable because application startup currently flushes its Redis database.

The database suite also creates a temporary PostgreSQL database and restricted application role to verify Alembic can migrate when `app` already exists and the role lacks database-wide `CREATE`. The connection in `DATABASE_URL` must be allowed to create databases and roles for this case; the test skips itself otherwise and removes its temporary database and role after running.

To include browser-to-API flows, add `WATCHTOWER_BROWSER_TESTS=1 WATCHTOWER_LIVE_BROWSER_TESTS=1` to that command after installing Playwright. Playwright starts a second API process and local Vaults stub on port 18080. The browser registers and signs in, then runs a separate project, environment, and monitor create/edit/delete workflow against the real API.

Browser tests exercise the real React/Vite UI with isolated API responses. Install their separate test-only dependency and Chromium once:

```bash
npm ci --prefix frontend/tests/e2e
./frontend/tests/e2e/node_modules/.bin/playwright install chromium
```

Then run from the repository root:

```bash
WATCHTOWER_BROWSER_TESTS=1 bash tests/run_all.sh
```

Playwright starts its own Vite server on port 14173 and tests desktop, tablet, and mobile viewports. Failure traces and screenshots are written under `frontend/tests/e2e/test-results/`. Most browser cases mock `/api/v1` responses to check authentication, project and monitor form validation, navigation, retries, error messages, nested controls, and viewport layout; each also checks for uncaught browser errors. The opt-in live browser and Python tests use disposable PostgreSQL and Redis.

Run only the browser cases from the repository root with `npm test --prefix frontend/tests/e2e`. To run the live browser cases, use `WATCHTOWER_LIVE_BROWSER_TESTS=1` with that command and provide `DATABASE_URL`, `REDIS_URL`, `COOKIE_KEY`, and `AUTH_API_URL` for disposable services.

The deploy workflow runs this test runner with browser and live API tests, plus the frontend build and production image smoke test, in its `validate` job on pull requests and main. Image builds wait for validation to pass and run only on main.

With Docker available, run `bash tests/test_frontend_image.sh` from the root to build and smoke-test the production frontend image. CI runs this check in its validation job too.
