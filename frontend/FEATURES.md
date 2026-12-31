# Watchtower frontend features

## UI workflow reliability

- Browser voice activity detection ends an utterance after 500 ms of silence to send transcription requests sooner; natural pauses may need a longer threshold.
- Account creation signs in immediately so a successful registration opens the authenticated command room.
- API responses with `ok: false` or an `error` field surface their message in the UI, including when the server returns HTTP 200.
- Failed sign-out keeps the current session visible and explains the error. Failed project saves show an error inside the form so the user can retry.
- The overview keeps a Projects control available when data exists, and its retry control stays above the systems map when loading fails.
- Playwright checks these workflows, missing resource recovery, nested resource controls, and viewport fit on desktop, tablet, and mobile. Opt-in browser tests also exercise registration and resource CRUD through the real API.

## Documentation

- Added `BUILD_FRONTEND.md` with API-driven implementation rules, frontend-only scope, verification guidance, and the required `FEATURES.md` handoff workflow.

## Implemented

- The production container now serves a built React bundle through Nginx on port 5173. `VITE_API_URL` is applied when the container starts through `/runtime-config.js`; local Compose keeps the Vite development workflow.
- Replaced project and environment card grids with responsive data tables containing resource names, descriptions, counts/status, full IDs, and row actions.
- Replaced hash navigation with History API routes: `/`, `/projects`, `/projects/{project_id}`, `/projects/{project_id}/environments/{environment_id}`, and `/projects/{project_id}/environments/{environment_id}/monitors/{monitor_id}`; direct links and browser back/forward preserve resource context.
- Projects workspace with responsive list, loading/empty/error states, create/edit forms, deletion confirmation, and refresh controls.
- Project CRUD integration using `GET/POST /api/v1/projects` and `GET/PUT/DELETE /api/v1/projects/{project_id}` with cookie credentials.
- Defensive project response normalization for the API's open-object list and detail response schemas.
- Fixed project collection parsing for the backend's actual `{ projects: { "<uuid>": { id, name, description } } }` response and added handling for 200-level `{ error }` mutation responses.
- Project environment workspace opened from each project, with responsive list, loading/empty/error states, create and edit forms, and project-level environment counts.
- Environment integration using `GET/POST /api/v1/projects/{project_id}/environments` and `GET/PUT /api/v1/projects/{project_id}/environments/{environment_id}` with UUID-keyed response normalization.
- Environment monitor workspace with monitor counts, responsive tables, nested detail URLs, endpoint links, create/edit forms, deletion confirmation, and loading/empty/error states.
- Monitor CRUD integration using `GET/POST /api/v1/projects/{project_id}/environments/{environment_id}/monitors` and `GET/PUT/DELETE /api/v1/projects/{project_id}/environments/{environment_id}/monitors/{monitor_id}`.
- Expandable monitor table subrows showing current state, recorded uptime percentage, sample count, and the newest 25 embedded `status_history` checks; monitor data refreshes silently every 15 seconds.
- Overview uptime pivot sourced entirely from the nested `GET /api/v1/projects` response, with collapsible project, environment, and monitor rows; current health, history-based uptime bars, and sample counts roll up across the hierarchy and refresh every 15 seconds. Hovering or focusing a monitor row reveals a refresh action that reloads that monitor from its detail endpoint.
- Manual uptime-pivot refresh bypasses the projects cache with `GET /api/v1/projects?cache=false`; initial and automatic loads retain the endpoint's default cache behavior.
- Updated project and environment create/edit payloads to the current API fields: `name` and `description`.
- Cleaned `src/App.jsx` so it only handles session restoration, page selection, navigation, and layout composition; feature UI and API calls remain in their designated modules.
- Reorganized the frontend according to `APP_STRUCTURE_BLUEPRINT.md`: pages, layouts, reusable components, API services, data hooks, and styles now live in their designated `src/` folders.
- Split page/chrome styling into `src/styles/auth.css`, `src/styles/dashboard.css`, and `src/styles/header.css`, imported from `src/main.jsx`.

- Sticky header remains visible while scrolling.
- Sign in with `POST /api/v1/auth/login`.
- Create an account with `POST /api/v1/auth/register`, then establish a session with `POST /api/v1/auth/login`.
- Restore the current session with `GET /api/v1/auth/me`.
- Sign out with `POST /api/v1/auth/logout`.
- Cookie-aware requests using `credentials: include`.
- Responsive command room with a holographic project systems map and uptime views.
- `VITE_API_URL` configuration with a `http://localhost:8000` fallback.
- Auth, loading, error, operational, unavailable, and pending states.

## API assumptions

- Authentication request bodies use `{ username, password }`.
- The API sets/reads the authenticated session through cookies.
- Browser authentication uses a session cookie established by login; registration alone does not create a session.
- Project responses may wrap records under `projects`, `items`, `results`, or `data`; the frontend also accepts direct arrays, keyed objects, and individual project objects.

- Replaced the authenticated dashboard chrome with an immersive holo command room. Project controls open in a persistent route panel; navigation retains History API routes and cookie-authenticated behavior.

- Removed the frontend health workspace and health navigation. Backend health endpoints remain available for infrastructure checks, but the browser app is now centered on the Core and Project Control holo panels.
- Core project satellites now open a project control route containing a focused uptime pivot plus project edit, environment CRUD, monitor CRUD, and monitor refresh controls.

- Project satellite panels are responsive and transient: they close after 1.8 seconds without pointer/focus interaction, while re-entry keeps them open; clicking the active satellite or rail item, the panel header, the close button, or Escape closes the panel.

- The command-deck greeting panel was replaced by a transient AI-core welcome bubble that appears when the overview mounts, points toward the core, and expires after 4.2 seconds.

- Production UI palette uses warm graphite surfaces and cream text across auth, tables, and nested project panels. The Holo core and controls retain cyan/blue cues; status badges and legends use green for nominal and amber/red for degraded/fault states, while nominal project orbs stay cyan.
