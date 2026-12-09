# Watchtower AI Orb Holo View Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the geographic Cesium planet with a procedural rotating AI orb and make the orb-backed Holo workspace persistent across all authenticated routes.

**Architecture:** Keep CesiumJS for WebGL scene rendering, camera orbit/zoom, depth, and picking, but hide the geographic globe and imagery. Split the current large `ProjectSystemMap` responsibility into a reusable orb scene layer plus React HUD/panel ownership. Use pure deterministic layout helpers for local Cartesian project placement and keep DOM project rails/panels as the accessible source of operational information.

**Tech Stack:** React 19, CesiumJS 1.148.x, Vite 7, `vite-plugin-cesium`, plain CSS, Node test runner, Docker Compose.

**Spec:** `docs/superpowers/specs/2026-12-09-watchtower-ai-orb-holo-design.md`

## Global Constraints

- The central visual is a rotating AI orb, not a planet or geographic map.
- Cesium geographic globe/imagery must be hidden or removed from the scene.
- Project positions are deterministic visual layout coordinates only and are not presented as geography.
- Preserve project status, names, environment/monitor counts, uptime, errors, refresh behavior, routes, authentication, and API contracts.
- Preserve persistent Holo routing: Overview, Projects, and Service Health open as panels over the orb.
- No hard-coded Cesium ion token or required proprietary asset.
- Reduced motion disables continuous rotation, pulses, blinking, and animated panel transitions while preserving selection and keyboard operation.
- No page-level horizontal overflow at desktop or 390px.
- Work only in `/srv/projects/personal/Watchtower` on branch `dev`; do not push or deploy production.

## Review Focus

- No geographic globe, imagery, terrain, or Earth-like styling remains visible behind the orb.
- Orb animation and Cesium Viewer lifecycle do not leak render callbacks, primitives, or event handlers.
- Project coordinates remain deterministic and bounded as fleet size changes; no project is silently omitted.
- Pointer/camera interaction cannot trap focus or prevent DOM controls from working.
- Route panels preserve the orb underneath and do not create a second competing app shell.
- Missing Cesium resources, reduced-motion preferences, empty fleets, and 390px layouts remain usable.

---

### Task 1: Add the orb architecture and layout-helper contracts

**Files:**
- Create: `frontend/src/components/overview/orbLayout.js`
- Create: `frontend/tests/ai-orb-contract.test.mjs`
- Modify: `frontend/src/components/overview/ProjectSystemMap.jsx`
- Modify: `frontend/src/pages/OverviewPage.jsx`
- Modify: `frontend/src/App.jsx`

**Interfaces:**
- `getProjectOrbPosition(index: number, total: number) -> { x: number, y: number, z: number, ring: number, angle: number }` returns bounded local Cartesian coordinates.
- `getProjectOrbStatus(status: boolean|string|null|undefined) -> "nominal"|"warning"|"fault"|"pending"|"unknown"` remains the single status normalization path.
- `ProjectSystemMap({ projects, onNavigate })` remains the external component boundary.

- [ ] Write failing tests for hidden globe intent, `AIOrb`/orb scene markers, deterministic local placement, persistent route workspace, and absence of geographic/planet labels.
- [ ] Run `node --test frontend/tests/ai-orb-contract.test.mjs` and verify RED.
- [ ] Extract pure layout/status helpers into `orbLayout.js`; add tests for totals 0, 1, 2, 5, 20, deterministic output, bounded radius, and status mapping.
- [ ] Refactor component naming and markup from globe/planet language to orb/core/satellite language without changing the public `ProjectSystemMap` signature.
- [ ] Update OverviewPage/App contracts so route panels remain children of the persistent Holo workspace.
- [ ] Run the focused test and verify GREEN.

### Task 2: Replace the Cesium globe with a procedural AI orb

**Files:**
- Modify: `frontend/src/components/overview/ProjectSystemMap.jsx`
- Create: `frontend/src/components/overview/AiOrbScene.jsx` if the Cesium scene boundary is split
- Test: `frontend/tests/ai-orb-contract.test.mjs`

**Interfaces:**
- `AiOrbScene({ projects, selectedProjectId, onSelectProject, reducedMotion })` owns Cesium Viewer/primitive lifecycle.
- It exposes no backend data access and emits only project selection/camera actions.

- [ ] Add a RED assertion that `viewer.scene.globe.show` is false and no `OpenStreetMapImageryProvider`/geographic imagery is created.
- [ ] Configure the viewer as open space: hidden globe, no terrain imagery, dark sky/background, no hard-coded ion credential.
- [ ] Add a layered procedural orb centered at local origin: luminous core, translucent shell, rotating rings, and restrained energy filaments using Cesium primitives/materials.
- [ ] Add per-frame or callback-driven orb rotation and pulse values; keep handles so all callbacks/primitives are removed on unmount.
- [ ] Add reduced-motion branch that freezes the orb at its default orientation and removes pulse/blink effects.
- [ ] Run focused contract tests and a Vite build; verify the scene compiles and the viewer lifecycle is represented.

### Task 3: Render projects as orbital satellites around the orb

**Files:**
- Modify: `frontend/src/components/overview/AiOrbScene.jsx`
- Modify: `frontend/src/components/overview/ProjectSystemMap.jsx`
- Modify: `frontend/src/components/overview/orbLayout.js`
- Test: `frontend/tests/ai-orb-contract.test.mjs`

- [ ] Add a RED/contract assertion for one Cesium project entity per input project, using the real project ID/name/status.
- [ ] Place project markers in local Cartesian coordinates from `getProjectOrbPosition`; distribute ring/angle/depth deterministically for small and large fleets.
- [ ] Style nominal/warning/fault/pending/unknown satellites with text/icon/status metadata in addition to color.
- [ ] Add orbit paths or connection beams as visual-only links; do not label them as network or geographic routes.
- [ ] Connect Cesium picking and DOM project-rail selection to one selected-project state and camera-focus action.
- [ ] Preserve existing project route navigation and panel dismissal.
- [ ] Run focused tests, all frontend contract tests, and the build.

### Task 4: Make the orb workspace the persistent application shell

**Files:**
- Modify: `frontend/src/App.jsx`
- Modify: `frontend/src/pages/OverviewPage.jsx`
- Modify: `frontend/src/signal-room.css`
- Test: extend `frontend/tests/ai-orb-contract.test.mjs`

- [ ] Assert route navigation keeps `OverviewPage`/orb workspace mounted while ProjectsPage and HealthPage render inside `.holo-route-panel` overlays.
- [ ] Move or rename remaining globe/planet copy to orb/core/satellite terminology.
- [ ] Keep greeting, fleet totals, refresh/service-health action, tabs, status legend, project rail, selected-project panel, errors, loading, empty state, and uptime pivot inside the Holo workspace.
- [ ] Keep close-panel behavior keyboard reachable and preserve browser history/back behavior.
- [ ] Add CSS for orb glow, rings, satellites, beams, HUD panels, persistent route overlays, mobile layout, and reduced-motion static fallback.
- [ ] Verify the route-panel overlay does not create page-level overflow or cover the close control at 390px.

### Task 5: Verify runtime behavior and remove obsolete globe implementation

**Files:**
- Modify/delete only obsolete Cesium-globe source/tests/styles discovered during review
- Modify: `docs/superpowers/specs/2026-12-08-watchtower-cesium-globe-design.md` to mark it superseded by the AI-orb spec
- Modify: `.superpowers/sdd/2026-12-08-watchtower-holographic-systems-map-plan/progress.md`

- [ ] Run all frontend contract suites, the orb layout tests, and `docker compose run --rm --no-deps frontend npm run build` after `npm ci` has refreshed the Compose dependency volume.
- [ ] Rebuild the dev frontend with `docker compose up -d --build frontend`.
- [ ] Browser-check desktop and 390px shell: orb workspace loads, no page overflow, route panels open/close, and no console errors. Use an authenticated session for project selection; if unavailable, record that limitation.
- [ ] Inspect bounded frontend logs and confirm no Cesium lifecycle errors or repeated initialization.
- [ ] Run `git diff --check`, review exact changed paths, and confirm no backend/API/auth files changed.
- [ ] Update the SDD ledger with RED/GREEN evidence, runtime limitations, and any deferred visual polish.

## Suggested commits

1. `test: define AI orb scene contract`
2. `feat: replace globe with procedural AI orb`
3. `feat: place projects in orbital local space`
4. `feat: persist Holo panels across app routes`
5. `test: verify orb workspace runtime and cleanup obsolete globe code`

Do not push or deploy these commits without explicit direction.
