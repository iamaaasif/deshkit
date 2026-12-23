#!/usr/bin/env bash
# Run every check, 4 at a time (JOBS=8 for more), and print only what failed. Exit 1 if anything did.
# With --full also build the packages, install them in empty folders, check the size and speed limits, run the shared
# cases on other runtimes, and check the documentation.
set -uo pipefail
cd "$(dirname "$0")/.."
logs=$(mktemp -d)
trap 'rm -rf "$logs"' EXIT
status=0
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
# Wait for all that was started, and say how each of them ended.
report() {
  local name
  for name in "${!pids[@]}"; do
    if wait "${pids[$name]}"; then
      echo "ok    $name  $(grep -E 'Tests +[0-9]|passed|^OK|No errors|Success|works|0 wrong|0 broken' "$logs/$name" | tail -1)"
    else
      status=1
      echo "FAIL  $name"
      tail -40 "$logs/$name"
    fi
  done
  pids=()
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
report
if [ "${1:-}" = --full ] && [ $status = 0 ]; then
  { pnpm -s build && (cd pipeline && uv run -q deshkit-pipeline build); } >"$logs/build" 2>&1 ||
    { tail -40 "$logs/build"; exit 1; }
  run package-js tools/package-test.sh js
  run package-python tools/package-test.sh python
  run package-php tools/package-test.sh php
  run docs tools/docs-check.sh
  run runtimes node tools/runtime-test.mjs
  report
  # By itself, because the other checks would slow it down.
  run budgets node tools/budgets.mjs
  report
fi
exit $status
