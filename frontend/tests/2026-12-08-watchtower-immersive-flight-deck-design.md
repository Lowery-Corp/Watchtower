# Watchtower Immersive Flight Deck Extension

Date: 2026-12-08
Status: approved

## Intent

Make the authenticated overview feel like a full-screen holographic command surface rather than a card inside a dashboard page. The existing uptime pivot remains available through a tab switch so operators can move between spatial awareness and exact tabular inspection without changing routes.

## Design

- Keep the existing dashboard header as the command rail.
- Add a tablist directly below it with two tabs: `SYSTEMS MAP` and `UPTIME PIVOT`.
- `SYSTEMS MAP` is the default and fills the remaining viewport with the holographic field.
- `UPTIME PIVOT` shows the existing totals and detailed pivot table in the current operational layout.
- The active tab uses a cyan instrument underline and an explicit selected state; do not rely on color alone.
- Switching tabs is local UI state and must not reload, alter the URL, or refetch data.
- Preserve loading, empty, error, refresh, project-focus, project-navigation, and monitor-refresh behavior.
- On mobile, tabs remain full-width and the map stays vertically usable without page-level horizontal overflow.
- Respect reduced motion: tab changes are immediate and spatial map motion is disabled as already specified.

## Acceptance criteria

- The authenticated overview defaults to a full-screen systems map below the header.
- The map is visibly larger and no longer constrained as a conventional content card.
- Keyboard users can reach the tablist, see the selected state, and switch tabs with buttons.
- The pivot tab renders the existing summary totals and uptime table unchanged in behavior.
- Switching tabs preserves the loaded project data and focused project state where practical.
- Desktop and 390px browser checks show no page-level horizontal overflow.
