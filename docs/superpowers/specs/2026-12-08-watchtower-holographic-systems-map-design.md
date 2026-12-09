# Watchtower Holographic Systems Map

Date: 2026-12-08
Status: approved
Kind: software / operations dashboard

## Intent

Make Watchtower feel like a spacecraft monitoring its subsystems. The overview should read as a holographic systems map rather than a conventional CRUD dashboard, while detailed project, environment, monitor, health, and CRUD routes remain practical and familiar.

## Goals

- Make projects feel spatial: floating at different depths across a command canvas.
- Make system state legible at a glance: nominal, warning, failed, pending, and unknown.
- Make active issues demand attention through an alert beacon and incident callout, not color alone.
- Give project focus a tangible interaction: hover brings a project forward; click zooms into its spatial group.
- Preserve existing React routes, API contracts, authentication, data hierarchy, and CRUD flows.
- Work at desktop, tablet, and phone widths with reduced-motion behavior.

## Non-goals / anti-goals

- No backend, schema, API, auth, or data-model changes.
- No fake telemetry, fabricated incidents, or invented system metrics.
- No WebGL dependency or canvas-rendered scene; use CSS perspective, transforms, and existing React state.
- No scroll-jacking, parallax tied to page scroll, game-like scoring, or unreadable neon HUD clutter.
- No color-only status communication; every alert has text/icon/marker support.

## Approved approach

Use a CSS-based holographic command canvas in the existing overview page. Project cards become spatial nodes positioned by deterministic index-based CSS variables. Their current real status determines the node treatment. The overview keeps the current operational summary and uptime pivot, but the project field becomes the visual anchor. Clicking a project focuses/zooms the project group in place and exposes a clear action to open the existing project detail route. Existing detail pages remain the authoritative operational surfaces.

### Alternatives considered

1. CSS holographic canvas — selected. Gives depth and zoom without a new rendering dependency, remains inspectable and responsive, and preserves existing React structure.
2. WebGL star-map scene — rejected. It would add a new rendering surface and accessibility/performance burden for an operations dashboard.
3. Static sci-fi dashboard skin — rejected. It would be safer but would not deliver the requested spatial feeling or make projects feel like systems in a ship.

## Visual language

- Canvas: near-black graphite/navy with a restrained cyan-blue atmospheric wash.
- Depth: perspective grid, faint orbital rings, thin scanlines, depth haze, and layered node shadows.
- Nodes: translucent dark panels with cyan edge light and compact telemetry metadata.
- States: cyan/green nominal, amber warning, red fault, slate pending/unknown.
- Faults: beacon pulse plus a compact `ATTENTION` callout with the existing issue text.
- Typography: warm white display headings, compact monospace telemetry labels, readable body copy.
- Motion: 180–260ms focus transitions; issue beacon pulse is slow and interruptible; `prefers-reduced-motion` freezes pulses and replaces spatial movement with outline/focus changes.

## Interaction

- Overview loads with the current projects visible in the field; no hidden content depends on animation completion.
- Hover/focus raises the selected node in z-order, increases edge clarity, and reveals secondary metadata.
- Clicking a project node sets the focused project in existing React state and applies a CSS zoom/focus treatment to that node and its nearby system context.
- The focused node exposes an `OPEN PROJECT SYSTEMS` action using the existing project navigation callback.
- A reset/back control returns to the full fleet view.
- On phones, the field becomes a vertically ordered depth stack with the same focus and navigation behavior; it must not require horizontal dragging.

## Accessibility

- Every project node remains a real button or existing interactive element with an accessible name.
- Status text and issue labels remain in the DOM.
- Focus-visible styling is stronger than hover styling.
- Blink/pulse is disabled under reduced motion and never conveys the only failure signal.
- Keyboard users can move through projects, focus one, activate it, and reach the existing detail action.

## Acceptance criteria

- The overview visibly reads as a holographic systems map at desktop width.
- Projects have spatial separation and a clear depth hierarchy.
- A project with a real warning/failure state gets a visible alert beacon and text callout.
- Clicking a project focuses it and exposes the existing route action without changing API behavior.
- Existing tables/pivot/detail pages still render and navigate correctly.
- Mobile layout has no page-level horizontal overflow.
- Reduced-motion mode removes movement/pulsing while retaining state clarity.
- Frontend contract tests and Dockerized Vite build pass.
- Live dev browser verification passes at desktop and phone widths.
