# Watchtower Hybrid Solar-System Holo View

Date: 2026-12-08
Status: proposed for approval

## Intent

Transform the authenticated Watchtower overview into a full-screen holographic solar-system command view. The scene is centered on a Watchtower planet; real projects appear as orbiting system bodies. Operators can rotate and zoom the scene while retaining readable operational HUD information, keyboard access, project alerts, and the existing uptime pivot.

## Approaches considered

1. CSS 3D orbital scene: simple and maintainable, but DOM nodes and visual depth are tightly coupled.
2. Canvas/WebGL: strongest visual simulation, but introduces dependency/performance/accessibility complexity.
3. Hybrid CSS 3D plus DOM overlay: CSS transforms create the scene while semantic DOM nodes carry interaction, labels, alerts, focus, and navigation. Chosen because it gives the spacecraft feel without sacrificing Watchtower operations or accessibility.

## Chosen design

### Full-screen command surface

- The authenticated overview becomes a viewport occupying the full area below the application rail.
- The greeting (`Good to see you, l.jarvis.claw.`), refresh/service-health controls, status totals, tabs, legend, and interaction hint are HUD layers inside the Holo view.
- The dashboard does not show a conventional overview card around the scene.
- The existing `SYSTEMS MAP` and `UPTIME PIVOT` tabs remain available within the HUD.

### Solar-system scene

- A central Watchtower planet/core is the visual anchor.
- Projects are positioned on orbital rings at deterministic radii, angles, and depth layers derived from project index and fleet count.
- Each project remains a semantic DOM article/button with its real project name, status, environment count, monitor count, alert text, focus state, and existing `/projects/{id}` navigation.
- Visual project bodies are styled as holographic satellites/planets; status is communicated by color plus text/icon labels.
- Selecting a project brings its body forward, dims unrelated bodies, and exposes the existing project-system action.

### Rotation and zoom

- Pointer drag rotates the scene one-to-one while the pointer is held; release settles without a decorative fling.
- Wheel zooms in/out with bounded camera scale.
- Touch uses pointer events and `touch-action: none` on the scene, with pinch zoom supported through two active pointers where practical.
- Rotation and zoom are local view state and never alter routes or operational data.
- A reset-camera control returns to the default orbit angle and zoom.
- Keyboard users get explicit rotate-left, rotate-right, zoom-in, zoom-out, and reset buttons; drag is an enhancement, not the only way to operate the view.

### Pivot tab

- The `UPTIME PIVOT` tab replaces the orbit scene with the existing totals and detailed pivot table inside the same full-screen Holo shell.
- No API calls, data shape, monitor refresh behavior, or route changes are introduced.
- Switching tabs preserves loaded data and camera/focus state.

### Accessibility and reduced motion

- HUD tabs retain `role=tablist`, `role=tab`, `aria-selected`, `aria-controls`, and `role=tabpanel`.
- Project nodes remain keyboard-focusable buttons with accessible names and live status text.
- Camera controls have visible labels and focus rings.
- Reduced-motion mode disables orbital animation, drag release motion, scanline motion, and alert blinking; the scene becomes a static centered orbital layout with the same semantic information.
- The scene must remain usable at 390px without horizontal page overflow; internal scene clipping is intentional and controlled.

## Non-goals

- No WebGL, canvas renderer, new animation dependency, backend, schema, API, auth, or data-model changes.
- No fabricated project telemetry, incidents, uptime, or orbital metadata exposed as operational facts.
- No replacement of the detailed pivot table or project routes.

## Acceptance criteria

- Authenticated overview is a full-screen Holo command surface, not a conventional content card.
- Greeting and all existing home-page operational controls are part of the Holo HUD.
- Watchtower planet is centered; project nodes visibly occupy orbital depth around it.
- Pointer drag rotates the scene; wheel/pinch or controls zoom it; reset restores the default camera.
- Project focus, alerts, keyboard operation, and existing project navigation still work.
- Pivot tab remains complete and behaviorally unchanged.
- Reduced-motion mode is static and accessible.
- Existing frontend contract tests, new interaction contracts, Docker build, and desktop/mobile browser checks pass.
