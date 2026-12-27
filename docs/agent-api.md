# Watchtower Agent API

## Create a key

Authenticate with the normal Watchtower browser session and create a key:

```http
POST /api/v1/api-keys
Content-Type: application/json

{"name":"uptime-agent","expires_at":"2027-01-01T00:00:00Z"}
```

The response contains the plaintext `key` exactly once. Store it securely. Listing keys only returns metadata; it never returns plaintext again.
Watchtower stores a one-way digest and key metadata in PostgreSQL. The old hardcoded development key is not seeded by the database migration.

## Agent requests

Send the key in `X-API-Key`. Agent routes are read-only.

- `GET /api/v1/agent/monitors` — all monitors for the key's profile.
- `GET /api/v1/agent/projects/{project_uuid}/monitors` — monitors for one project.
- `GET /api/v1/agent/monitors/{monitor_uuid}/stats` — one monitor's uptime summary.

Use optional `from` and `to` ISO-8601 query parameters to limit statistics to a time window. The statistics are based on the status history retained by Watchtower.

```bash
curl -H "X-API-Key: wtk_v1_<prefix>_<secret>" \
  https://dwt-backend.johnmgrubbs.io/api/v1/agent/monitors
```

Never place a real key in logs, shell history, URLs, source code, or issue reports.
