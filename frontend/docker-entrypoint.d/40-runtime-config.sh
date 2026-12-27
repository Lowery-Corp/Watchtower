#!/bin/sh
set -eu

if ! printf '%s' "${VITE_API_URL:-}" | grep -Eq '^https?://[A-Za-z0-9.-]+(:[0-9]+)?/?$'; then
    echo 'VITE_API_URL must be an HTTP(S) origin' >&2
    exit 1
fi

printf 'window.__WATCHTOWER_CONFIG__ = { apiUrl: "%s" };\n' "$VITE_API_URL" > /usr/share/nginx/html/runtime-config.js
