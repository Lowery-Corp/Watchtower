# Watchtower Immersive Flight Deck Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the authenticated Watchtower overview a full-screen holographic Flight Deck with local tabs for the systems map and exact uptime pivot.

**Architecture:** Keep `OverviewPage` as the owner of the active tab state. Add semantic tab buttons and two view panels around the existing `ProjectSystemMap`, summary totals, and `UptimePivot`. Add an immersive overview modifier in the existing CSS layer so the map occupies the viewport below the dashboard header without changing routing or data fetching.

**Tech Stack:** React 19, Vite 7, plain CSS, Node test runner, Docker Compose frontend.

**Spec:** `docs/superpowers/specs/2026-12-08-watchtower-immersive-flight-deck-design.md`

## Global Constraints

- Preserve existing routes, API contracts, authentication, data hierarchy, CRUD behavior, refresh actions, and project navigation.
- Tabs are local React state; switching them does not change the URL or refetch data.
- `SYSTEMS MAP` is the default active tab and fills the remaining viewport below the header.
- `UPTIME PIVOT` keeps the existing totals/table behavior.
- Use semantic buttons/tab roles, visible selected state, keyboard focus, and reduced-motion-safe transitions.
- No page-level horizontal overflow at desktop or 390px.
- Work only in `/srv/projects/personal/Watchtower` on branch `dev`; do not push or deploy production.

## Review Focus

- Initial tab state must be systems map, not pivot.
- Tab switching must not remount or refetch the uptime data source.
- The map must fill the viewport while the pivot remains readable and intentionally scrollable.
- Error/loading/empty states must remain visible and correctly placed.
- Mobile tab labels and map controls must remain reachable at 390px.

---

### Task 1: Add the tab contract and overview view state

**Files:**
- Modify: `frontend/src/pages/OverviewPage.jsx`
- Test: `frontend/tests/immersive-flight-deck-contract.test.mjs`

**Interfaces:**
- `OverviewPage` owns `activeOverviewTab`, initialized to `systems-map`.
- Tab buttons expose `role="tab"`, `aria-selected`, and stable `data-overview-tab` values.
- View panels expose `role="tabpanel"` and stable `data-overview-panel` values.

- [ ] **Step 1: Write the failing contract test**

Assert the overview source contains `useState`, the two tab values, a `SYSTEMS MAP` tab, an `UPTIME PIVOT` tab, `aria-selected`, `role="tabpanel"`, the existing `ProjectSystemMap`, and the existing `UptimePivot`.

- [ ] **Step 2: Run the test to verify RED**

Run: `node --test frontend/tests/immersive-flight-deck-contract.test.mjs`
Expected: FAIL because the overview has no tab system.

- [ ] **Step 3: Implement the minimal tab state**

Add `useState("systems-map")`. Render a tablist before the overview content. Keep the existing heading, error/loading/empty branches, map, summary totals, and pivot, but conditionally display the map panel or pivot panel based on the active tab. Do not alter `useUptimePivot()` or its callbacks.

- [ ] **Step 4: Run the focused test to verify GREEN**

Run: `node --test frontend/tests/immersive-flight-deck-contract.test.mjs`
Expected: PASS.

### Task 2: Make the systems map an immersive full-screen surface

**Files:**
- Modify: `frontend/src/signal-room.css`
- Modify: `frontend/src/styles/dashboard.css` only if needed for overview shell sizing
- Test: extend `frontend/tests/immersive-flight-deck-contract.test.mjs`

**Interfaces:**
- Consumes `.overview-page`, `.overview-tabs`, `.overview-tab`, `.overview-panel`, `.overview-panel--active`, and `.systems-map` markup from Task 1.
- Produces full-height map styling below the dashboard header and a readable pivot panel.

- [ ] **Step 1: Add failing visual assertions**

Assert CSS contains the overview tab selectors, selected-state treatment, viewport sizing for the map panel, and a mobile media query for the tabs.

- [ ] **Step 2: Run the test to verify RED**

Run: `node --test frontend/tests/immersive-flight-deck-contract.test.mjs`
Expected: FAIL on missing immersive selectors.

- [ ] **Step 3: Implement the immersive shell**

Add the tab rail and selected-state underline; set the overview shell to span the available dashboard width; make the systems-map panel fill `calc(100vh - header height - tab rail)` with the map field flexing to the available height; remove the conventional card framing in immersive mode; keep the pivot panel constrained/readable with its existing table scroll behavior; stack tabs full-width on mobile.

- [ ] **Step 4: Run focused tests and build**

Run: `node --test frontend/tests/signal-room-contract.test.mjs frontend/tests/holographic-map-contract.test.mjs frontend/tests/immersive-flight-deck-contract.test.mjs && docker compose run --rm --no-deps frontend npm run build`
Expected: all tests pass and Vite exits 0.

### Task 3: Rebuild dev frontend and verify both tabs

**Files:**
- Modify: only files required by verification findings
- Test: all three frontend contract tests

- [ ] **Step 1: Run the complete gate**

Run the three Node contract tests, the Docker Vite build, and `git diff --check`.

- [ ] **Step 2: Rebuild only the dev frontend**

Run: `docker compose up -d --build frontend`
Expected: frontend is serving on the dev port; database/cache remain intact.

- [ ] **Step 3: Browser verify the public dev shell**

At `https://dwatchtower.johnmgrubbs.io/`, verify the new source is served, desktop and 390px shell widths have no horizontal overflow, and no console errors occur. With an authenticated session or safe fixture data, verify default systems-map tab, tab switching, pivot rendering, keyboard focus, and map height. Record any auth/data limitation.

- [ ] **Step 4: Review the exact diff**

Run path-limited status/diff, `git diff --check`, and verify no backend/data files changed. Do not push or deploy production.
