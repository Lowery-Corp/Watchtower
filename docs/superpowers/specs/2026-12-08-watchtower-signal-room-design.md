# Watchtower Signal Room visual revamp

Date: 2026-12-08
Status: awaiting approval
Kind: software / operations dashboard

## Intent

Make Watchtower feel like a focused operations instrument rather than a generic dark CRUD dashboard. The redesign should help an operator answer three questions quickly: what is healthy, what changed, and where should I look next?

## Goals

- Establish a coherent Signal Room visual system across authentication, overview, health, projects, environments, and monitors.
- Preserve existing routes, API behavior, data hierarchy, and CRUD flows.
- Improve hierarchy: status first, identity second, detail and actions third.
- Make tables, uptime rollups, banners, forms, and empty states feel like one product.
- Add restrained interaction polish: fast hover/press feedback, clear focus states, and short interruptible transitions.
- Keep the interface usable at desktop, tablet, and phone widths.

## Non-goals

- No backend, schema, authentication, API, or data-model changes.
- No new dashboard information architecture or route family.
- No decorative WebGL, parallax, or motion-heavy command-center effects.
- No new dependency unless the existing stack cannot support the interaction cleanly.

## Anti-goals

- Generic “AI dashboard” gradients, glassmorphism, oversized rounded cards, or purple/violet accents.
- Hiding operational detail behind decorative charts.
- Animating every section on scroll or delaying access to data.
- Replacing familiar labels with clever copy.

## Chosen approach

Signal Room: retain the dark operations-room foundation, refine it into a measured graphite system with warm off-white text, cool blue action states, and semantic green/amber/red status signals. Use a compact top command bar, stronger section rhythm, fewer competing borders, and a single surface family.

Why this approach: it preserves Watchtower’s existing monitoring identity and current user expectations while addressing the present visual issues without turning operational software into a marketing site.

## Visual system

- Canvas: near-black graphite with a subtle cool-blue atmospheric wash.
- Surfaces: two levels only—raised panel and inset data surface.
- Type: keep the existing system/Manrope direction, but establish a clear display/body/mono scale.
- Accent: electric blue for navigation, actions, links, and focus.
- Status: green healthy, amber attention, red failure, slate pending; never rely on color alone.
- Geometry: 10–12px functional radius, 1px rules, compact controls, generous page-level spacing.
- Mark: keep the ◈ concept, but give it a cleaner signal/radar treatment in the shared brand block.

## Surface plan

1. Auth: make the control-room label, welcome message, form, and API endpoint read as one calm entry sequence; improve input focus, error placement, button press feedback, and mobile framing.
2. App chrome: refine the sticky header into a clear brand/navigation/account bar; use an active route indicator that reads as a state, not a filled pill; preserve keyboard navigation and add visible focus treatment.
3. Overview: make the uptime pivot the primary object; turn the summary row into an operational status strip with stronger numbers and quieter labels; improve hierarchy rows, monitor affordances, and refresh feedback.
4. Health: give the system banner a stronger signal edge and compact supporting metadata; make health cards consistent with the pivot and project surfaces.
5. Projects / environments / monitors: use one table language, one action language, and one detail-heading pattern; keep destructive actions quiet until intent is clear; make empty and loading states purposeful.

## Motion

- Auth entrance once on load: short opacity/translate transition.
- Buttons: 150ms transform/opacity feedback with subtle active scale.
- Hover states: color/border/surface changes only; no tilt.
- Menus/dialogs: origin-aware transitions under 250ms.
- Respect prefers-reduced-motion.

## Verification

- Existing frontend build remains green.
- Add focused assertions for shared visual states where the project test setup allows.
- Run available test/build checks.
- Verify the live frontend at desktop and mobile widths after rebuild.
- Confirm auth, navigation, overview data, health refresh, project actions, and monitor actions remain functional.

## Builder calls

- Use existing component boundaries and CSS before adding dependencies.
- Prefer CSS transitions and existing React primitives over a new animation library.
- If live data is unavailable, verify real empty/loading states and report populated-state gaps.
