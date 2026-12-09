# Watchtower AI Orb Holo View Design Update

Date: 2026-12-09
Status: approved direction

## Intent

Replace the geographic-looking Cesium planet with a central rotating AI orb. Cesium remains the 3D scene and camera engine, but the scene becomes open holographic space: the orb is the command core, projects are local 3D satellites around it, and every application route opens as a panel over the persistent Holo workspace.

## Architecture

- Hide the Cesium geographic globe; do not render Earth-like imagery or geographic terrain.
- Keep Cesium Viewer for WebGL rendering, camera orbit/zoom, depth ordering, entity picking, and post-processing.
- Create a procedural orb from Cesium primitives and materials rather than requiring a binary model asset for the first implementation.
- Render the orb from layered geometry: luminous core, translucent shell, counter-rotating rings, energy filaments, and restrained pulse/bloom effects.
- Place projects in deterministic local Cartesian coordinates around the orb. These coordinates are visual layout only and are never presented as geography.
- Keep project names/status/counts in DOM-backed React panels and project rails for accessibility; Cesium entities are the visual/pointer layer.
- Keep the globe workspace persistent beneath Overview, Projects, and Service Health routes. Route pages become dismissible overlay panels.

## Orb visual language

- Nominal: cyan/blue orb energy and project links.
- Warning: amber ring/beam emphasis plus a visible warning label.
- Fault: red energy pulse and explicit FAULT/ATTENTION text; never color alone.
- Unknown/pending: slate/white low-intensity treatment.
- No photorealistic planet surface, continents, geographic imagery, or Earth-like terrain.
- The orb rotates continuously only when motion is allowed. Reduced-motion mode freezes the geometry and replaces pulse/blink effects with static emphasis.

## Interaction

- Drag or pointer orbit rotates the camera around the orb.
- Wheel/pinch zooms toward or away from the orb with bounded distance.
- Clicking a project entity or its DOM rail item focuses the camera and opens the project panel.
- Reset returns to the orb-centered default camera.
- The orb remains visible behind all panels unless a panel intentionally uses a full-height analyst layout.
- Keyboard users can operate the project rail, camera controls, panel tabs, and close actions without canvas interaction.

## Data and safety

- Project status, names, environments, monitors, uptime, errors, and refresh operations continue to use existing API hooks.
- No fabricated telemetry or geographic meaning is added.
- No backend, schema, API, authentication, or route contract changes.
- Cesium ion remains optional; the no-token scene must function without remote terrain or proprietary imagery.

## Acceptance criteria

- The central visual is a rotating AI orb, not a planet or map.
- The Cesium geographic globe/imagery is hidden or removed from the scene.
- Projects appear as 3D satellites/markers around the orb and can be selected.
- The orb remains the persistent visual foundation across overview, projects, and health panels.
- Greeting, fleet totals, status, alerts, uptime pivot, project details, and route pages appear as Holo panels.
- Reduced-motion mode is static and still fully usable.
- Desktop and 390px browser checks have no page-level horizontal overflow.
- Tests prove orb setup, hidden globe state, project placement, panel persistence, route overlays, and Cesium build/runtime integration.
