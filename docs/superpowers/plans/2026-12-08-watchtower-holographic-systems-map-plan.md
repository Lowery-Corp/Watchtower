# Watchtower Holographic Systems Map Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the overview's conventional uptime-first presentation with a responsive CSS holographic systems map where real projects float in depth, surface their status, and zoom into existing project routes.

**Architecture:** Add a focused `ProjectSystemMap` React component that consumes the existing `useUptimePivot()` project data and `onNavigate` callback. Keep the current totals, error, loading, empty, and uptime-pivot surfaces as supporting operational detail, but place the map first on the overview. Use deterministic CSS custom properties for node depth/position, React state for focus, and CSS perspective/transforms for the visual effect. No new dependency or WebGL.

**Tech Stack:** React 19, Vite 7, plain CSS, Node test runner, Docker Compose frontend.

**Spec:** `docs/superpowers/specs/2026-12-08-watchtower-holographic-systems-map-design.md`

## Global Constraints

- Preserve existing routes, API contracts, authentication, data hierarchy, CRUD behavior, and project navigation.
- Use only real `projects` data returned by `useUptimePivot()`; do not invent telemetry or incidents.
- Use CSS perspective/transform layers, not WebGL or a new animation dependency.
- Keep status readable through labels, icons, and text in addition to color.
- Support desktop, tablet, phone, keyboard focus, and `prefers-reduced-motion`.
- No page-level horizontal overflow; mobile uses a stacked spatial field.
- Work in `/srv/projects/personal/Watchtower` on branch `dev`; do not push or alter the separate production host.

## Review Focus

- A project with a real warning/failure status must show an alert marker and text callout without requiring hover.
- A project with no environments/monitors must still render as a valid node and remain navigable.
- Long project names and many projects must not overlap unreadably or overflow the viewport.
- Keyboard activation must focus a project and expose its existing project route action.
- Reduced-motion mode must remove zoom/pulse movement while retaining focus and alert state.

---

### Task 1: Add the focused project-map component with a failing contract test

**Files:**
- Create: `frontend/src/components/overview/ProjectSystemMap.jsx`
- Modify: `frontend/src/pages/OverviewPage.jsx`
- Test: `frontend/tests/holographic-map-contract.test.mjs`

**Interfaces:**
- `ProjectSystemMap({ projects, onNavigate })` consumes the existing `useUptimePivot()` project objects and the existing navigation callback.
- Project nodes expose `data-project-id`, `data-status`, `aria-label`, and an `OPEN PROJECT SYSTEMS` action that calls `onNavigate` with `/projects/{encodedProjectId}`.

- [ ] **Step 1: Write the failing contract test**

Read the component source and assert it defines `ProjectSystemMap`, accepts `projects` and `onNavigate`, renders `data-project-id`, includes the `OPEN PROJECT SYSTEMS` action, and contains the reduced-motion-safe focus contract marker.

- [ ] **Step 2: Run the contract test to verify RED**

Run: `node --test frontend/tests/holographic-map-contract.test.mjs`
Expected: FAIL because the new component does not exist.

- [ ] **Step 3: Implement the minimal component**

Create the map with: a semantic section heading; a field wrapper; one node per project; deterministic inline CSS variables `--node-x`, `--node-y`, `--node-depth`, and `--node-delay` derived only from index; status normalization for nominal/warning/fault/pending/unknown; a status marker; project name; environment/monitor counts; optional issue text from existing summary data; and an action button that navigates to the existing project route. Keep the focused node in local state and render a reset/fleet-view control. Do not add fake issue text when the summary has none.

Mount `<ProjectSystemMap projects={projects} onNavigate={onNavigate} />` before the uptime totals/pivot in `OverviewPage`, preserving all existing loading/error/empty branches.

- [ ] **Step 4: Run the contract test to verify GREEN**

Run: `node --test frontend/tests/holographic-map-contract.test.mjs`
Expected: PASS.

### Task 2: Build the holographic visual system and state treatment

**Files:**
- Modify: `frontend/src/signal-room.css`
- Modify: `frontend/src/styles/dashboard.css` only if existing overview spacing conflicts with the map
- Test: extend `frontend/tests/holographic-map-contract.test.mjs`

**Interfaces:**
- Consumes the component classes/data attributes from Task 1.
- Produces the visual states `.systems-map`, `.systems-map__field`, `.system-node`, `.system-node[data-status="nominal|warning|fault|pending|unknown"]`, `.system-node[data-focused="true"]`, `.system-node__alert`, and `.systems-map__reset`.

- [ ] **Step 1: Add failing visual-contract assertions**

Assert the stylesheet contains perspective, the field grid/scanline treatment, node depth transforms, focused-node treatment, warning/fault alert marker, and a `prefers-reduced-motion` rule scoped to the systems map.

- [ ] **Step 2: Run the focused contract test to verify RED**

Run: `node --test frontend/tests/holographic-map-contract.test.mjs`
Expected: FAIL on the missing systems-map selectors.

- [ ] **Step 3: Implement the visual system**

Add a deep field with subtle perspective grid and scanline layers; style nodes as translucent instrument modules with cyan edge light; use status-specific marker colors and alert beacons; make hover/focus raise and sharpen a node; make the focused node scale forward while dimming non-focused nodes; keep the animation short and interruptible; add a static alert treatment under reduced motion. Use CSS `clamp()` sizing and a mobile media query that resets node transforms into a one-column depth stack.

- [ ] **Step 4: Run focused tests and the Docker build**

Run: `node --test frontend/tests/holographic-map-contract.test.mjs && docker compose run --rm --no-deps frontend npm run build`
Expected: all contract tests pass and Vite exits 0.

### Task 3: Integrate overview hierarchy, empty/loading/error states, and route behavior

**Files:**
- Modify: `frontend/src/pages/OverviewPage.jsx`
- Modify: `frontend/src/components/overview/ProjectSystemMap.jsx`
- Modify: `frontend/src/signal-room.css`
- Test: extend `frontend/tests/holographic-map-contract.test.mjs`

**Interfaces:**
- Keeps `refresh`, `refreshMonitor`, `refreshingMonitors`, and existing route callbacks unchanged.
- Keeps the uptime pivot available below the map as the detailed subsystem table.

- [ ] **Step 1: Add route/state assertions**

Assert the overview source still contains `useUptimePivot`, the error retry callback, loading/empty branches, the map mount, the uptime pivot mount, and the project route template.

- [ ] **Step 2: Run the focused contract test**

Run: `node --test frontend/tests/holographic-map-contract.test.mjs`
Expected: FAIL until all integration markers are present.

- [ ] **Step 3: Implement integration details**

Place the map inside the overview after the heading and before the summary totals. Ensure the map remains absent when loading with zero projects, and the empty state remains the primary call to action when no projects exist. Keep API error messaging visible above/below the map with retry. Make node focus/reset and `OPEN PROJECT SYSTEMS` use the existing `onNavigate` callback and avoid direct page reloads. Add an `aria-live` status summary for the focused project without duplicating the full table.

- [ ] **Step 4: Run tests and build**

Run: `node --test frontend/tests/signal-room-contract.test.mjs frontend/tests/holographic-map-contract.test.mjs && docker compose run --rm --no-deps frontend npm run build`
Expected: all tests pass and Vite exits 0.

### Task 4: Live dev rebuild and browser verification

**Files:**
- Modify: only files required by verification findings
- Test: both frontend contract tests

- [ ] **Step 1: Run the complete frontend gate**

Run: `node --test frontend/tests/signal-room-contract.test.mjs frontend/tests/holographic-map-contract.test.mjs && docker compose run --rm --no-deps frontend npm run build`
Expected: all tests pass and build exits 0.

- [ ] **Step 2: Rebuild the dev frontend service only**

Run from `/srv/projects/personal/Watchtower`: `docker compose up -d --build frontend`
Expected: the Watchtower frontend is running on the dev port without recreating database/cache services.

- [ ] **Step 3: Verify the rendered overview**

Use a browser against `https://dwatchtower.johnmgrubbs.io/` at desktop and 390px widths. With an authenticated session or safe fixture data, verify floating project nodes, focused zoom state, alert marker visibility, keyboard focus, route action, mobile stacking, and no page-level horizontal overflow. If authentication/data access blocks the overview, verify the unauthenticated shell plus static build/source markers and record the blocked surfaces.

- [ ] **Step 4: Review the exact diff**

Run `git -c core.filemode=false diff --check`, a path-limited diff for the new spec/plan, overview component/page, styles, and tests, and verify no backend/data files changed. Do not push or deploy production.
