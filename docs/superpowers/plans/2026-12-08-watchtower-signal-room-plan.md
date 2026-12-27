# Watchtower Signal Room Visual Revamp Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Restyle the Watchtower frontend into a coherent Signal Room operations interface without changing routes, APIs, authentication, or data behavior.

**Architecture:** Keep the current React/Vite component structure and existing CSS files. Establish shared design tokens and interaction primitives in `frontend/src/index.css`, then apply them through the existing auth, chrome, overview, health, table, form, and detail styles. Use CSS transitions and existing markup wherever possible; add small semantic class hooks only when the current markup cannot express the desired state.

**Tech Stack:** React 19, Vite 7, Tailwind CSS v4 import, plain CSS, Docker Compose dev server, browser verification.

**Spec:** `docs/superpowers/specs/2026-12-08-watchtower-signal-room-design.md`

## Global Constraints

- Preserve existing routes, API behavior, authentication, data hierarchy, and CRUD flows.
- Do not modify backend, database, schema, or authentication behavior.
- Use graphite canvas, warm off-white text, electric blue actions/focus, and semantic green/amber/red/slate states.
- Avoid purple/violet accents, glassmorphism, oversized rounded cards, parallax, tilt, scroll-jacking, and decorative WebGL.
- Prefer existing component boundaries and CSS; do not add an animation dependency.
- Motion uses short interruptible transitions and respects `prefers-reduced-motion`.
- Work in `/srv/projects/personal/Watchtower` on branch `dev`; ignore only the pre-existing executable-bit mode noise with `core.filemode=false`.

## Review Focus

- Authenticated and unauthenticated routes must retain their current layout and submit behavior while receiving new styling.
- Empty, loading, error, pending, healthy, warning, and failed states must remain visually distinguishable without relying on color alone.
- Keyboard focus must remain visible through the sticky header, forms, tables, dialogs, and action buttons.
- Mobile navigation and tables must not introduce horizontal page overflow; only intentionally scrollable data tables may scroll.
- Existing live data and refresh actions must remain usable while hover/press transitions are active.

---

### Task 1: Establish the Signal Room design tokens and global interaction layer

**Files:**
- Modify: `frontend/src/index.css`
- Modify: `frontend/src/index.html`
- Test: `frontend/tests/signal-room-contract.test.mjs`

**Interfaces:**
- Produces shared CSS custom properties for canvas, surfaces, text, accent, status, borders, radii, shadows, and easing.
- Produces shared focus, button press, reduced-motion, body background, and typography behavior consumed by all existing frontend styles.

- [ ] **Step 1: Write the failing contract test**

Create a dependency-free Node test that reads `src/index.css` and asserts the presence of the Signal Room token names, the blue accent token, semantic status tokens, a reduced-motion media query, and the absence of a violet/purple token value.

- [ ] **Step 2: Run the contract test to verify RED**

Run: `node --test frontend/tests/signal-room-contract.test.mjs`
Expected: FAIL because the new token contract does not yet exist.

- [ ] **Step 3: Implement the global layer**

Add one authoritative `:root` token block and consolidate the duplicate global rules in `index.css` so the page uses the Signal Room palette consistently. Add `:focus-visible`, `:active`, reduced-motion, selection, link, and button defaults. Update `index.html` theme color and metadata to match the graphite canvas.

- [ ] **Step 4: Run the contract test to verify GREEN**

Run: `node --test frontend/tests/signal-room-contract.test.mjs`
Expected: PASS.

- [ ] **Step 5: Run the frontend build**

Run: `cd frontend && npm run build`
Expected: Vite exits 0 with no CSS or JSX errors.

### Task 2: Restyle auth and application chrome

**Files:**
- Modify: `frontend/src/layouts/AuthLayout.jsx` only if a semantic class hook is needed
- Modify: `frontend/src/layouts/DashboardLayout.jsx` only if a semantic class hook is needed
- Modify: `frontend/src/styles/auth.css`
- Modify: `frontend/src/styles/header.css`
- Test: extend `frontend/tests/signal-room-contract.test.mjs` with auth/chrome selector assertions

**Interfaces:**
- Keeps `AuthPage`, login/create-account forms, navigation callbacks, account display, and logout behavior unchanged.
- Consumes Task 1 tokens and interaction primitives.

- [ ] **Step 1: Add failing selector assertions**

Assert that the auth and dashboard styles contain selectors for visible focus, active press feedback, the active navigation state, and the responsive navigation layout.

- [ ] **Step 2: Run the contract test to verify RED**

Run: `node --test frontend/tests/signal-room-contract.test.mjs`
Expected: FAIL on the missing Signal Room interaction selectors.

- [ ] **Step 3: Implement auth/chrome styling**

Refine the auth shell into a calm entry sequence with a signal-mark block, tighter copy width, clearer form hierarchy, visible error treatment, and responsive framing. Refine the sticky header into a compact brand/navigation/account bar; make active navigation a line/state treatment rather than a filled pill; add accessible focus and press states.

- [ ] **Step 4: Run focused tests and build**

Run: `node --test frontend/tests/signal-room-contract.test.mjs && cd frontend && npm run build`
Expected: PASS and Vite exit 0.

### Task 3: Restyle overview, uptime pivot, and health surfaces

**Files:**
- Modify: `frontend/src/styles/dashboard.css`
- Modify: `frontend/src/styles/health.css`
- Modify: `frontend/src/styles/tables.css`
- Modify: `frontend/src/components/health/HealthCard.jsx` only if status text/semantic hooks are required
- Modify: `frontend/src/components/uptime/UptimePivot.jsx` only if status/interaction hooks are required
- Test: extend `frontend/tests/signal-room-contract.test.mjs` with pivot/health state assertions

**Interfaces:**
- Keeps `OverviewPage`, `HealthPage`, `UptimePivot`, and `HealthCard` data props and callbacks unchanged.
- Produces consistent status-strip, uptime-row, refresh-action, and health-card presentation.

- [ ] **Step 1: Add failing state-selector assertions**

Assert the CSS contract for healthy, warning, bad, pending, unknown, hover, focus, and refresh-disabled states.

- [ ] **Step 2: Run the contract test to verify RED**

Run: `node --test frontend/tests/signal-room-contract.test.mjs`
Expected: FAIL on the missing state selectors/tokens.

- [ ] **Step 3: Implement the overview/health treatment**

Make the uptime pivot the visual center: strengthen the operational summary strip, reduce competing borders, clarify hierarchy rows, and make monitor refresh affordances feel intentional. Give health banners and cards a shared signal edge and metadata rhythm. Keep tables intentionally scrollable on narrow screens without causing page-level overflow.

- [ ] **Step 4: Run focused tests and build**

Run: `node --test frontend/tests/signal-room-contract.test.mjs && cd frontend && npm run build`
Expected: PASS and Vite exit 0.

### Task 4: Restyle projects, environments, monitors, forms, and detail states

**Files:**
- Modify: `frontend/src/styles/projects.css`
- Modify: `frontend/src/styles/environments.css`
- Modify: `frontend/src/styles/monitors.css`
- Modify: `frontend/src/styles/tables.css`
- Modify: `frontend/src/components/projects/ProjectForm.jsx` only if semantic state hooks are required
- Modify: `frontend/src/components/environments/EnvironmentForm.jsx` only if semantic state hooks are required
- Modify: `frontend/src/components/monitors/MonitorForm.jsx` only if semantic state hooks are required
- Test: extend `frontend/tests/signal-room-contract.test.mjs` with form/detail/action assertions

**Interfaces:**
- Keeps all existing CRUD callback signatures, navigation routes, confirmation behavior, and form field names.
- Produces one shared table/action/detail language across project, environment, and monitor views.

- [ ] **Step 1: Add failing selector assertions**

Assert selectors for resource tables, detail headings, form errors, primary/secondary/danger actions, empty states, loading states, and mobile detail layout.

- [ ] **Step 2: Run the contract test to verify RED**

Run: `node --test frontend/tests/signal-room-contract.test.mjs`
Expected: FAIL on the new resource-state contract.

- [ ] **Step 3: Implement resource surfaces**

Apply the two-level surface system, compact action controls, clearer table density, strong resource names, quieter destructive actions, purposeful empty/loading states, and consistent detail headings. Use explicit status text plus color/markers. Add only the smallest class hooks needed for states not represented in current markup.

- [ ] **Step 4: Run focused tests and build**

Run: `node --test frontend/tests/signal-room-contract.test.mjs && cd frontend && npm run build`
Expected: PASS and Vite exit 0.

### Task 5: Browser verification and live dev refresh

**Files:**
- Modify: only files required by verification findings from Tasks 1–4
- Test: `frontend/tests/signal-room-contract.test.mjs`

- [ ] **Step 1: Run the complete frontend test/build gate**

Run: `node --test frontend/tests/signal-room-contract.test.mjs && cd frontend && npm run build`
Expected: all tests pass and Vite exits 0.

- [ ] **Step 2: Rebuild/restart only the frontend service**

Run from `/srv/projects/personal/Watchtower`: `docker compose up -d --build frontend`
Expected: frontend container is running; backend, Postgres, and Redis remain running.

- [ ] **Step 3: Verify live routes**

Check the public Watchtower route and use a browser at desktop and mobile widths. Verify login shell, navigation, overview/uptime pivot, health, projects, and at least one detail/form state. Record any authenticated surfaces that cannot be reached without credentials.

- [ ] **Step 4: Inspect the exact diff**

Run: `git -c safe.directory=/srv/projects/personal/Watchtower -c core.filemode=false status --short --branch`, `git ... diff --check`, and a path-limited diff for only the design doc, frontend source, and frontend test. Confirm no backend/data files changed and the pre-existing executable-bit changes remain unmodified.

- [ ] **Step 5: Commit only after verification**

Do not push. If the user later requests a commit, stage only the design doc, plan, frontend source/style files, and frontend test; exclude the pre-existing mode-only changes unless explicitly requested.
