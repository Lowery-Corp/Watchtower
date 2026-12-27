# Watchtower Security Analysis

Date: 2026-12-07
Scope: `/srv/projects/personal/Watchtower` source tree, Docker Compose files, Dockerfiles, GitHub Actions deployment workflow, and publicly reachable production endpoints.

Assessment type: source/configuration review with unauthenticated production probes. This is not a penetration test. No user password, production token, private key, or deployment secret was accessed or recorded.

Remediation update (2026-12-26): H-01's source-level issue has been addressed by a static Nginx production image and runtime API URL configuration. C-01 and H-05 have now been addressed in source by removing the in-memory database and fixed default key, adding PostgreSQL models and a migration, and storing only one-way API-key digests. Existing keys exposed by the historical source should be rotated. The original assessment below records the 2026-12-07 state; it does not claim the updated code has been deployed or that the other findings are resolved.

## Executive summary

Watchtower has useful baseline controls: authentication is delegated to Vaults, API keys are compared with `hmac.compare_digest`, CORS is restricted to the configured frontend origin, cookies are marked `HttpOnly` and `Secure`, and the deployment workflow uses immutable commit-tagged image tags.

The current design is not ready for production security without remediation. The most important risks are:

1. A deterministic default API key and its plaintext value are embedded in application source and copied into every process that imports the in-memory database.
2. The production deployment builds and runs the Vite development server rather than a production frontend artifact.
3. PostgreSQL and Redis are published on host ports in both development and the generated production Compose file.
4. Session logout/revocation is inconsistent: validation uses one token header while logout sends another, and the blacklist implementation is unfinished.
5. Redis is flushed on every backend startup, which destroys cache and any Redis-backed revocation state.
6. The application intentionally stores projects, monitor state, and API-key records in memory; restarts lose state and can restore revoked/default credentials.
7. User-controlled monitor URLs can make the backend perform SSRF requests.
8. Login and API-key authentication have no visible rate limiting or abuse controls.
9. Shared-server runtime environment files are group-readable and may expose secrets.

Current production observation: the production frontend and health endpoint respond successfully, but `GET /api/v1/agent/monitors` currently returns HTTP 404. The new agent API is therefore not deployed in production at the time of this review.

Overall rating: HIGH RISK for production use until the Critical and High findings are addressed.

## Findings

### C-01 — Source-embedded deterministic API credential

Severity: Critical

Evidence:

- `backend/db/database.py:410-428` defines `_DEFAULT_API_KEY` as a fixed plaintext value.
- The same record stores both `key_digest` and plaintext `key`.
- The default is seeded automatically whenever the module is loaded.

Impact:

Anyone who can read the repository, image layers, source bundle, process memory, or an error/debug artifact can authenticate to the read-only agent API as the seeded user. If this code reaches production, the credential is no longer secret and is identical across reloads/deployments. Because the application is in-memory, a restart can also restore a credential that an operator believed had been revoked.

Remediation:

- Remove the plaintext default from committed source.
- Generate a development-only key outside the repository, or inject it through a secret manager/runtime environment.
- Store only a digest; never retain the plaintext after the one-time creation response.
- Use a distinct production key generated during deployment and rotate any key that has ever been used with this source.
- Add a startup guard that refuses to run in production when a default/dev credential is present.

### H-01 — Production frontend runs the Vite development server

Severity: High

Evidence:

- `frontend/Dockerfile:12` starts `npm run dev -- --host 0.0.0.0`.
- The production workflow builds that Dockerfile directly in `.github/workflows/deploy.yml:52-62`.
- The generated production Compose service therefore runs the development server rather than `npm run build` followed by a production web server.

Impact:

Development-server behavior increases attack surface and may expose source modules, HMR endpoints, dependency metadata, or verbose errors. It is slower and less deterministic than a static production artifact and makes a successful HTTP 200 insufficient evidence that the intended production bundle is running.

Remediation:

Use a multi-stage frontend image: `npm ci`, `npm run build`, then serve the generated `dist` directory with a minimal production server or hardened edge proxy. Do not expose Vite/HMR in production. Add a deployment check that rejects `/@vite/client` and `/src/` responses from the public route.

### H-02 — PostgreSQL and Redis are publicly published by the production Compose template

Severity: High

Evidence:

- `.github/workflows/deploy.yml:116-117` publishes PostgreSQL.
- `.github/workflows/deploy.yml:131-132` publishes Redis.
- The development `docker-compose.yaml` also publishes both services on all host interfaces.

Impact:

The database and cache become reachable through the server's network interfaces. A firewall mistake, exposed Tailscale node, or host compromise can turn these internal services into direct attack targets. Redis may permit data access or destructive commands if authentication/network controls are absent.

Remediation:

Remove host `ports` for PostgreSQL and Redis from production; use the private Compose network. Bind development-only ports to `127.0.0.1` when needed. Add explicit network policy/firewall validation and require Redis authentication/TLS when Redis crosses a trust boundary.

### H-03 — Logout does not reliably revoke the validated session

Severity: High

Evidence:

- `backend/auth/dependencies.py:15-30` reads the session cookie and validates it through Vaults.
- `backend/repositories/auth.py:48-56` sends logout to Vaults with `Authorization: Bearer <token>`.
- `backend/repositories/auth.py:33-36` validates tokens against Vaults with a different `token` header.
- `backend/api/v1/endpoints/auth.py:63-65` deletes a hardcoded `access_token` cookie rather than `settings.cookie_key`.
- `backend/repositories/jwt_token_blacklist.py` contains TODOs rather than a completed revocation implementation.

Impact:

A logout request can report success locally while Vaults does not receive the token in the header it expects. Existing sessions may remain valid. If the configured cookie name changes, the browser cookie may not be deleted at all.

Remediation:

Define one authenticated logout contract with Vaults and test it end to end. Use `settings.cookie_key` consistently. Make logout fail closed or clearly report failure when revocation cannot be confirmed. Add an integration test proving: login, authenticated request, logout, then the same token is rejected.

### H-04 — Redis is flushed on every backend startup

Severity: High

Evidence:

- `backend/main.py:17-20` connects to Redis and immediately calls `redis_manager.flushdb()`.

Impact:

Every restart deletes all cached data and any future Redis-backed session blacklist, rate-limit counters, locks, or other shared state. A deploy or crash-restart can therefore erase revocation and abuse-control state.

Remediation:

Never flush a shared production Redis database during application startup. Use namespaced keys with TTLs, a separate disposable test database, and an explicit operator-approved reset command for development only. Add a startup test that fails if production mode attempts `FLUSHDB`.

### H-05 — In-memory persistence is unsafe for production authorization and monitoring data

Severity: High

Evidence:

- `backend/db/database.py` holds projects, environments, monitors, and API-key records in process memory.
- `backend/repositories/api_keys.py` mutates that structure directly.
- The default API-key block restores records on module reload.

Impact:

A process restart, container recreation, or multi-worker deployment loses newly created projects, monitor changes, API-key revocations, and usage timestamps. Different replicas would have different authorization state. This undermines availability, auditability, revocation, and incident response.

Remediation:

Treat the in-memory store as development-only. Before production, move projects, monitors, API-key metadata/digests, revocations, and audit events to PostgreSQL with migrations, constraints, transaction boundaries, and a deliberate secret-rotation procedure. Add a startup guard preventing production deployment with the in-memory backend.

### H-06 — User-controlled monitor URLs enable server-side request forgery

Severity: High

Evidence:

- `backend/schemas/monitors.py:3-7` accepts an unrestricted URL string.
- `backend/repositories/monitors.py:146-164` and `backend/tasks/tasks.py:20-33` issue HTTP requests directly to that URL from the backend.
- The reviewed path does not show scheme restrictions, private/loopback/link-local/metadata-address rejection, redirect controls, DNS-rebinding protection, or per-user egress quotas.

Impact:

An authenticated user can make the backend probe internal services reachable from the container or host, including localhost administrative endpoints, cloud metadata services, private databases, and other internal network targets. Repeated monitors can also create internal scanning and resource-exhaustion traffic.

Remediation:

Allow only explicitly required HTTP(S) schemes. Resolve DNS and reject loopback, link-local, private, multicast, carrier-grade NAT, reserved, and metadata-service addresses on every connection. Disable or validate redirects, re-check resolved destinations to mitigate DNS rebinding, enforce egress firewall rules, and add per-user quotas, concurrency limits, response-size limits, and short timeouts.

### H-07 — Runtime environment files are group-readable on the shared server

Severity: High

Evidence:

The reviewed dev-server checkout stores `.env`, `backend/.env`, and `frontend/.env` under the shared project path with group-readable permissions and the `developers` group. `backend/.env` contains database, cookie, and external-auth configuration values; the root `.env` contains database credentials.

Impact:

Any account in the shared developers group, or a process with shared-directory access, can read credentials and service configuration. Compromise of one developer account or an overly privileged build process can expose database credentials, cookie-signing material, and external-auth access.

Remediation:

Store secrets in a dedicated secret manager or protected deployment secret store. If host files are unavoidable, use a service-specific owner, mode `0600`, and a directory inaccessible to unrelated users. Rotate credentials exposed through overly broad permissions and ensure secret files are never copied into images or CI artifacts.

### M-01 — No visible login/API-key rate limiting or lockout

Severity: Medium

Evidence:

- `backend/api/v1/endpoints/auth.py` accepts login requests without a rate-limit dependency.
- `backend/auth/api_key_dependencies.py` and `backend/repositories/api_keys.py` perform authentication without a request budget or abuse control.
- The repository contains Redis infrastructure but no corresponding login/API-key limiter in the reviewed paths.

Impact:

Attackers can brute-force Vaults-backed login credentials, enumerate timing differences, or repeatedly test stolen API keys. The public endpoints can also be used for resource exhaustion.

Remediation:

Add IP/user/account-aware rate limits with trusted proxy handling, bounded request bodies/timeouts, exponential backoff or temporary lockout for repeated failures, and security telemetry. Do not rely on an untrusted client-supplied IP header.

### M-02 — Broad exception handling masks authentication outages

Severity: Medium

Evidence:

- `backend/api/v1/endpoints/auth.py:42-44` catches every exception and returns HTTP 401 with `Invalid username or password`.

Impact:

Vaults outages, DNS failures, TLS errors, schema changes, and programming bugs are indistinguishable from bad credentials. This slows incident response and can cause operators to rotate valid credentials or disable controls unnecessarily.

Remediation:

Return 401 only for an explicit credential rejection. Map upstream timeout/unavailability to 502/503, log a request ID and sanitized reason, and avoid logging credentials or tokens.

### M-03 — Dependency and image builds are not fully reproducible

Severity: Medium

Evidence:

- `frontend/Dockerfile:5-6` runs `npm install` after copying only `package.json`, not `package-lock.json`.
- `docker-compose.yaml:54` uses the floating `redis:latest` tag.
- The Dockerfiles use floating base tags (`python:3.12-slim`, `node:22-alpine`) rather than digests.

Impact:

A rebuild can silently receive changed dependencies or base images, creating supply-chain drift and making incident reproduction difficult.

Remediation:

Use `npm ci` with the lockfile, pin runtime images by digest or a controlled update process, pin Redis in development and production, generate SBOMs, scan images/dependencies, and retain provenance for deployed image digests.

### M-04 — Production deployment does not independently verify the intended application configuration

Severity: Medium

Evidence:

- The deployment workflow checks that `.env`, `backend/.env`, and `frontend/.env` exist, but does not assert that the production `AUTH_API_URL` is the production Vaults endpoint.
- The application reads `AUTH_API_URL` from `backend/.env` at runtime (`backend/core/config.py:3-10`).

Impact:

A present-but-wrong environment file can deploy a healthy Watchtower connected to development Vaults, or to an unintended authentication service. Health checks alone will not detect this configuration drift.

Remediation:

Add a non-secret configuration assertion during deployment: verify the exact expected production Vaults origin, frontend origin, and cookie settings without printing values. Add a contract smoke test that exercises the backend-to-Vaults auth path using intentionally invalid credentials and expects the correct rejection class.

### L-01 — Security headers and production hardening are not explicit

Severity: Low

Evidence:

The reviewed FastAPI application adds CORS and request IDs but does not add explicit security headers such as HSTS, `X-Content-Type-Options`, a restrictive `Content-Security-Policy`, or a frame-ancestors policy. The production frontend currently uses a development server, which also prevents reliable header hardening at the application boundary.

Impact:

Missing browser hardening increases the impact of future XSS, clickjacking, mixed-content, and content-sniffing mistakes.

Remediation:

Set headers at the production edge and/or application: HSTS after HTTPS is verified, `Content-Security-Policy`, `frame-ancestors 'none'`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, and an appropriate permissions policy. Validate them in a browser-level smoke test.

### L-02 — Containers run as root

Severity: Low

Evidence:

- `backend/Dockerfile:3-18` and `frontend/Dockerfile:1-8` define no `USER` instruction.
- The development Compose bind mounts expose host source trees to those processes (`docker-compose.yaml:15-17` and `38-40`).

Impact:

A vulnerability in the application or development server can provide root privileges inside the container and increase the impact of bind-mounted source-tree compromise or container escape weaknesses.

Remediation:

Create dedicated unprivileged users in both images, run with `USER`, make application directories read-only where possible, drop unnecessary Linux capabilities, use `no-new-privileges`, and avoid bind-mounting source code in production.

## Positive controls observed

- CORS uses a configured explicit origin rather than `*` while credentials are enabled (`backend/main.py:55-73`).
- Session cookies are marked `HttpOnly`, `Secure`, and `SameSite=Lax` (`backend/api/v1/endpoints/auth.py:25-33`).
- API-key digests are compared with `hmac.compare_digest` (`backend/repositories/api_keys.py:84-90`).
- The agent API is read-only GET routes in the reviewed implementation.
- The deployment workflow uses commit-specific image tags in addition to `latest` and sets `persist-credentials: false` for checkout.
- The production workflow uses a protected GitHub environment for deployment secrets.

## Priority remediation plan

### Before any production deployment

1. Remove the hardcoded/default API key and plaintext key field; rotate any key exposed by the repository.
2. Block SSRF destinations and add egress controls before allowing user-defined monitors in production.
3. Replace the production frontend dev server with a built static artifact.
4. Remove public PostgreSQL and Redis ports from production Compose.
5. Fix logout/revocation contract and add an end-to-end logout test.
6. Remove `FLUSHDB` from startup.
7. Lock down runtime `.env` files and rotate credentials exposed through group-readable permissions.
8. Add deployment assertions proving the production `AUTH_API_URL` points to production Vaults.

### Before calling the service production-ready

1. Move authorization and monitor state from memory to PostgreSQL.
2. Add rate limiting, audit events, and security telemetry.
3. Pin and scan images/dependencies and use lockfile-based frontend installs.
4. Add security headers and browser-level checks.
5. Add authenticated smoke tests for login, project loading, API-key creation/list/revocation, agent access, and post-revocation rejection.

## Verification notes

Checks performed:

- Source and configuration review of backend, frontend, Compose, Dockerfiles, and `.github/workflows/deploy.yml`.
- Existing backend unit suite: 4 tests passed in the available container environment.
- Production public probes on December 7, 2026: frontend HTTP 200, backend health HTTP 200, production Vaults docs HTTP 200, and invalid-credential login HTTP 401.
- Production agent endpoint probe: HTTP 404, indicating the new agent API was not deployed at review time.

No production secrets were printed, copied, or included in this document.
