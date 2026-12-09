# Watchtower Hybrid Solar-System Holo View Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the overview's framed map with a full-screen hybrid CSS-3D solar-system scene centered on a Watchtower planet, while preserving accessible project controls and the uptime pivot.

**Architecture:** Keep `OverviewPage` responsible for the full-screen shell, greeting, HUD tabs, loading/error/empty states, and pivot panel. Refactor `ProjectSystemMap` into a scene component with local camera state and pointer/wheel interaction; render the scene visually with CSS transforms while retaining semantic DOM project nodes. Extend `signal-room.css` for the viewport, planet, orbital rings, HUD, and reduced-motion fallback.

**Tech Stack:** React 19, Vite 7, plain CSS, pointer events, Node test runner, Docker Compose.

**Spec:** `docs/superpowers/specs/2026-12-08-watchtower-hybrid-solar-system-design.md`

## Global Constraints

- No WebGL, canvas renderer, new dependency, backend, API, authentication, schema, data-model, or route changes.
- Real project data only; project status remains boolean/null-aware.
- Existing project route `/projects/{encodedId}` and pivot table behavior remain intact.
- Pointer drag must track directly; wheel/pinch zoom is bounded; keyboard camera controls are available.
- Reduced-motion mode is static: no orbital animation, scanline movement, blinking, or release movement.
- No page-level horizontal overflow at desktop or 390px.
- Work only in `/srv/projects/personal/Watchtower` on branch `dev`; no push or production deployment.

## Review Focus

- Pointer capture and cleanup must not leave the scene stuck rotating after release or pointer cancellation.
- Zoom must be bounded and wheel events must not move the page while over the Holo scene.
- Project DOM controls must remain keyboard reachable even when the visual camera is rotated or zoomed.
- Loading, error, and empty branches must retain the greeting/HUD shell without rendering invalid project bodies.
- Reduced-motion mode must disable both decorative animation and interaction settle transforms.

---

### Task 1: Add failing contracts for the solar-system scene and full-screen shell

**Files:**
- Create: `frontend/tests/hybrid-solar-system-contract.test.mjs`
- Modify: `frontend/src/components/overview/ProjectSystemMap.jsx`
- Modify: `frontend/src/pages/OverviewPage.jsx`
- Modify: `frontend/src/signal-room.css`

- [ ] **Step 1: Write the failing test**

Assert the component source contains a central planet, orbital scene/container, pointer handlers, wheel handling, camera reset, zoom/rotation state, project-body rendering, and keyboard camera controls. Assert OverviewPage contains the greeting shell, HUD tablist, full-screen Holo classes, and both panels. Assert CSS contains planet/orbit/HUD/scene selectors, touch handling, bounded camera variables, and reduced-motion rules.

- [ ] **Step 2: Run the test to verify RED**

Run: `node --test frontend/tests/hybrid-solar-system-contract.test.mjs`
Expected: FAIL on missing solar-system scene and interaction markers.

### Task 2: Implement the hybrid solar-system scene

**Files:**
- Modify: `frontend/src/components/overview/ProjectSystemMap.jsx`
- Test: `frontend/tests/hybrid-solar-system-contract.test.mjs`

**Interfaces:**
- `ProjectSystemMap({ projects, onNavigate })` remains the public interface.
- Internal camera state is `{ rotationX, rotationY, zoom }` with bounded zoom.
- Project nodes retain `data-project-id`, `data-status`, `aria-label`, focus behavior, alerts, and existing navigation.

- [ ] **Step 1: Add camera interaction tests to the contract**

Pin source markers for `onPointerDown`, `onPointerMove`, `onPointerUp`, `onPointerCancel`, `setPointerCapture`, `onWheel`, `preventDefault`, zoom bounds, reset camera, and keyboard camera buttons.

- [ ] **Step 2: Run the focused test to verify RED**

Run: `node --test frontend/tests/hybrid-solar-system-contract.test.mjs`
Expected: FAIL because the current component has no camera interaction.

- [ ] **Step 3: Implement minimal camera state and scene markup**

Add pointer state refs and camera state. Pointer drag updates rotation directly while active; pointer release/cancel clears the drag state. Wheel prevents page scrolling and clamps zoom. Add reset, rotate-left/right, zoom-in/out buttons. Render a central Watchtower planet, orbital rings, and project bodies with deterministic polar coordinates derived from index and fleet count. Keep semantic project buttons and existing focus/action behavior.

- [ ] **Step 4: Run focused test to verify GREEN**

Run: `node --test frontend/tests/hybrid-solar-system-contract.test.mjs`
Expected: PASS.

### Task 3: Convert OverviewPage into the full-screen Holo HUD

**Files:**
- Modify: `frontend/src/pages/OverviewPage.jsx`
- Test: `frontend/tests/hybrid-solar-system-contract.test.mjs`

- [ ] **Step 1: Add HUD assertions**

Assert the greeting, service-health action, refresh action, status totals, legend, tablist, and map/pivot tabpanels remain represented in the overview source; assert loading/error/empty branches remain present.

- [ ] **Step 2: Implement shell integration**

Move the overview greeting and operational controls into the Holo shell. Keep the existing local tabs. Render the systems map as the primary full-screen panel and the pivot as the alternate panel. Do not refetch or change hook data.

- [ ] **Step 3: Run all frontend contract tests**

Run: `node --test frontend/tests/signal-room-contract.test.mjs frontend/tests/holographic-map-contract.test.mjs frontend/tests/immersive-flight-deck-contract.test.mjs frontend/tests/hybrid-solar-system-contract.test.mjs`
Expected: all tests pass.

### Task 4: Style and verify the full-screen solar-system experience

**Files:**
- Modify: `frontend/src/signal-room.css`
- Modify: `frontend/src/pages/OverviewPage.jsx` only if browser verification finds shell issues

- [ ] **Step 1: Add scene styling**

Create full-viewport Holo shell styles, HUD panels, central planet glow, orbital rings, satellite bodies, camera transform variables, interaction cursor/touch behavior, focused/alert states, pivot panel, mobile layout, and reduced-motion static fallback. Ensure all important state is also textual/iconographic.

- [ ] **Step 2: Build and run all tests**

Run the four frontend contract suites and `docker compose run --rm --no-deps frontend npm run build`.
Expected: all tests pass and Vite exits 0.

- [ ] **Step 3: Rebuild dev frontend**

Run: `docker compose up -d --build frontend`
Expected: frontend is serving on port 5177.

- [ ] **Step 4: Browser verify desktop and mobile**

At the dev route, verify the shell serves the new scene CSS, no console errors, no page-level horizontal overflow at desktop and 390px, and the shell remains usable. If authentication prevents project data, record that limitation rather than fabricating a result.

- [ ] **Step 5: Review diff scope**

Run `git diff --check`, inspect status, and confirm no backend/API/auth files changed. Append task results and any rulings to the SDD ledger.
