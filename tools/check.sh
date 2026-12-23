#!/usr/bin/env bash
# Run every check, 4 at a time (JOBS=8 for more), and print only what failed. Exit 1 if anything did.
# With --full also build the packages, install them in empty folders, check the size and speed limits, and check
# the documentation.
set -uo pipefail
cd "$(dirname "$0")/.."
logs=$(mktemp -d)
trap 'rm -rf "$logs"' EXIT
declare -A pids
if [ ! -d packages/php/vendor ]; then
  tools/php.sh packages/php composer install --quiet --no-interaction 2>&1 | grep -v -i 'tini\|zombie'
fi
run() {
  local name=$1
  shift
  while [ "$(jobs -rp | wc -l)" -ge "${JOBS:-4}" ]; do wait -n; done
  "$@" >"$logs/$name" 2>&1 &
  pids[$name]=$!
}
run js-lint pnpm -s lint
run js-types pnpm -s typecheck
run licences node tools/licences.mjs --check
run versions node tools/version.mjs --check
run js-test pnpm -s test --coverage
run py-lint sh -c 'cd packages/python && uv run -q ruff check . ../../examples && uv run -q ruff format --check . ../../examples'
run py-types sh -c 'cd packages/python && uv run -q mypy'
run py-test sh -c 'cd packages/python && uv run -q pytest --cov'
run data-lint sh -c 'cd pipeline && uv run -q ruff check . && uv run -q ruff format --check . && uv run -q mypy'
run data-test sh -c 'cd pipeline && uv run -q pytest'
run data-check sh -c 'cd pipeline && uv run -q deshkit-pipeline check'
run php-test tools/php.sh packages/php vendor/bin/phpunit
run php-types tools/php.sh packages/php vendor/bin/phpstan analyse --no-progress --memory-limit=1G
run php-lint tools/php.sh packages/php vendor/bin/php-cs-fixer check
run laravel tools/laravel-test.sh 8.2 12
status=0
for name in "${!pids[@]}"; do
  if wait "${pids[$name]}"; then
    echo "ok    $name  $(grep -E 'Tests +[0-9]|passed|^OK|No errors|Success' "$logs/$name" | tail -1)"
  else
    status=1
    echo "FAIL  $name"
    tail -40 "$logs/$name"
  fi
done
if [ "${1:-}" = --full ] && [ $status = 0 ]; then
  { pnpm -s build && (cd pipeline && uv run -q deshkit-pipeline build); } >"$logs/build" 2>&1 ||
    { tail -40 "$logs/build"; exit 1; }
  tools/package-test.sh js python php 2>&1 | grep -v -i 'tini\|zombie' && node tools/budgets.mjs && tools/docs-check.sh || status=1
fi
exit $status
