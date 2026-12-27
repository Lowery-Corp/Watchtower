#!/usr/bin/env bash
set -euo pipefail

repo_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$repo_root"

(cd backend && python -m unittest discover -s tests -p 'test_*.py')
python -m unittest discover -s tests -p 'test_*.py'
(cd frontend && node --test tests/*.test.mjs)

if [[ "${WATCHTOWER_BROWSER_TESTS:-0}" == "1" ]]; then
  (cd frontend/tests/e2e && npm test)
fi
