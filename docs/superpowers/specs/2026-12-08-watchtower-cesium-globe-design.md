# Watchtower Cesium Globe Holo View

Date: 2026-12-08
Status: approved

## Intent

Make the whole authenticated Watchtower app a globe-first Holo workspace modeled after the interaction pattern of God's Eye View: a persistent 3D planet is the primary surface, real Watchtower projects are selectable entities on it, and all operational information opens as HUD/panel overlays in the globe view.

## Architecture

- CesiumJS owns the globe, camera, entity placement, globe rotation, zoom, and screen-space picking.
- React owns the application HUD and panels: greeting, fleet totals, status legend, refresh/service-health actions, project detail panel, and uptime-pivot panel.
- `ProjectSystemMap({ projects, onNavigate })` remains the component boundary to avoid changing OverviewPage data ownership or routes.
- Project positions are deterministic visual placement coordinates derived from project order. They are not claimed geographic telemetry.
- Cesium ion is optional. Without a token, the view uses a keyless globe/imagery fallback; with `VITE_CESIUM_ION_TOKEN`, richer Cesium providers may be enabled later.

## User experience

- The globe fills the entire authenticated overview viewport below the application header.
- The greeting and operational totals are HUD panels over the globe, not content above it.
- A project entity can be clicked or focused from the accessible project list; the camera flies to it and opens its context panel.
- The project panel exposes status, environment/monitor counts, alert text, and the existing project route action.
- The uptime pivot opens as a full-height analyst panel over the globe. Closing it returns to the globe without changing route or refetching data.
- A compact control rail provides reset globe, zoom, and panel/tab actions.
- Keyboard users get a semantic project list and buttons in addition to Cesium pointer interaction.
- Reduced motion disables camera flight, globe spin, alert blinking, and panel motion; selection still works immediately.

## Data and safety

- Project status, names, environments, monitor counts, errors, and uptime remain sourced from existing API hooks.
- Synthetic Cesium coordinates are visual layout only and are not presented as real project locations.
- No backend, schema, auth, API, or route changes.
- Cesium is a frontend dependency; no WebGL application code is added outside the Cesium integration.

## Acceptance criteria

- The authenticated overview is a full-screen Cesium globe workspace, not a dashboard card or CSS-only scene.
- All home-page information is represented by Holo HUD/panel layers inside the globe workspace, including the greeting.
- Projects render as selectable Cesium entities and remain keyboard accessible through a DOM project list.
- Clicking/focusing a project opens a contextual panel and preserves existing project navigation.
- The uptime pivot opens as an in-world overlay panel and retains its existing data/actions.
- Globe reset, zoom, selection, and panel dismissal work without route changes.
- Desktop and 390px checks have no page-level horizontal overflow.
- Existing frontend contract tests, Cesium integration tests, Docker build, and browser checks pass.
