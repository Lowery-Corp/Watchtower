# Watchtower Cesium Globe Holo View Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the CSS solar-system scene with a full-screen Cesium globe workspace and React HUD panels while preserving Watchtower's real data and existing routes.

**Architecture:** Install CesiumJS as the only new frontend dependency. Refactor `ProjectSystemMap` to initialize and destroy a Cesium Viewer, add deterministic project Entities and screen-space selection, and render an accessible DOM project list plus contextual panel. Refactor `OverviewPage` so the greeting, totals, controls, and uptime pivot are overlays inside a full-screen Holo shell.

**Tech Stack:** React 19, CesiumJS, Vite 7, plain CSS, Node test runner, Docker Compose.

**Spec:** `docs/superpowers/specs/2026-12-08-watchtower-cesium-globe-design.md`

## Global Constraints

- No backend/API/auth/schema/data-model/route changes.
- Real project data only; deterministic globe coordinates are explicitly visual layout, not real geography.
- Cesium ion token is optional; do not hard-code credentials.
- Preserve project navigation, monitor refresh, loading/error/empty branches, and uptime pivot behavior.
- Reduced motion disables camera flights, globe spin, panel motion, and blinking; selection remains usable.
- No page-level horizontal overflow at desktop or 390px.
- Work in `/srv/projects/personal/Watchtower` on `dev`; no push or production deployment.

## Review Focus

- Viewer lifecycle: initialize once per mount and destroy on unmount without leaking handlers.
- Entity selection must map back to the real project ID and never fabricate operational values.
- Cesium must not crash when imagery/token/network is unavailable; fallback globe remains usable.
- DOM project list and panels must remain keyboard accessible independently of the canvas.
- Pivot panel and greeting must remain inside the full-screen workspace on mobile.

---

### Task 1: Add Cesium dependency and failing integration contract

**Files:**
- Modify: `frontend/package.json`
- Modify: `frontend/package-lock.json`
- Create: `frontend/tests/cesium-globe-contract.test.mjs`

- [ ] Write failing contract assertions for the Cesium package, Viewer lifecycle, globe entity APIs, selection handler, contextual panel, full-screen Holo shell, and optional token behavior.
- [ ] Run `node --test frontend/tests/cesium-globe-contract.test.mjs` and observe the expected failure.
- [ ] Install Cesium with npm and confirm the lockfile updates.

### Task 2: Implement Cesium globe and accessible project entities

**Files:**
- Modify: `frontend/src/components/overview/ProjectSystemMap.jsx`
- Modify: `frontend/tests/cesium-globe-contract.test.mjs`

- [ ] Add a `ref`-backed Cesium Viewer effect with cleanup and no hard-coded token.
- [ ] Configure a globe-first viewer with animation/timeline/geocoder/selection chrome disabled and a keyless imagery/ellipsoid fallback.
- [ ] Add deterministic project Entities using real project IDs, names, status-derived colors, and visual-only coordinates.
- [ ] Add ScreenSpaceEventHandler selection, camera focus, and contextual project panel.
- [ ] Add accessible DOM project list/buttons, camera reset/zoom controls, panel dismissal, and existing project-route action.
- [ ] Add reduced-motion behavior and a visible fallback message when Cesium initialization fails.

### Task 3: Move all overview information into the Holo workspace

**Files:**
- Modify: `frontend/src/pages/OverviewPage.jsx`
- Modify: `frontend/src/signal-room.css`
- Modify: `frontend/tests/cesium-globe-contract.test.mjs`

- [ ] Keep `useUptimePivot()` and all existing branches unchanged in behavior.
- [ ] Render greeting, service-health action, fleet totals, tabs, refresh, legend, project panel, and pivot panel as overlay HUD elements inside the full-screen Holo shell.
- [ ] Keep the pivot table available as a full-height overlay without changing its data/actions.
- [ ] Style the Cesium container, HUD panels, accessible project rail, alerts, mobile layout, and reduced-motion fallback.

### Task 4: Build, browser verify, and inspect scope

- [ ] Run all frontend contract tests and the Docker Vite build.
- [ ] Rebuild the dev frontend with `docker compose up -d --build frontend`.
- [ ] Verify desktop and 390px dev shell behavior, no page overflow, no console errors, and Cesium resource loading. If authentication blocks entity rendering, record that limitation.
- [ ] Run `git diff --check`, inspect status, and confirm no backend/API/auth files changed.
