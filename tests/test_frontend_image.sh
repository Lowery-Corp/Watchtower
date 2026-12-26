#!/usr/bin/env bash
set -euo pipefail

repo_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
image_tag="watchtower-frontend-smoke:local"
container_id=""

cleanup() {
  if [[ -n "$container_id" ]]; then
    docker stop "$container_id" >/dev/null
  fi
}
trap cleanup EXIT

docker build --network host -t "$image_tag" "$repo_root/frontend" >/dev/null
container_id="$(docker run -d --rm -e VITE_API_URL=http://127.0.0.1:8000 "$image_tag")"

for _ in {1..30}; do
  if docker exec "$container_id" wget -q -O /dev/null http://127.0.0.1:5173/; then
    break
  fi
  sleep 1
done

config="$(docker exec "$container_id" wget -q -O - http://127.0.0.1:5173/runtime-config.js)"
[[ "$config" == *'http://127.0.0.1:8000'* ]]
docker exec "$container_id" wget -q -O - http://127.0.0.1:5173/projects/example | grep -q '<div id="root"'
if docker exec "$container_id" wget -q -O /dev/null http://127.0.0.1:5173/@vite/client; then
  echo 'Vite development route is exposed by the production image' >&2
  exit 1
fi

echo 'Production frontend image smoke test passed'
