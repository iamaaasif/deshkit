#!/usr/bin/env bash
# Check the documentation: the generated pages are up to date, every example prints what the page says, and every link
# inside the site goes somewhere. The programs in examples/ still print what they did.
# Needs: pnpm build, deshkit-pipeline build, Docker.
set -euo pipefail
cd "$(dirname "$0")/.."
node tools/docs-reference.ts --check
export ASTRO_TELEMETRY_DISABLED=1
log=$(mktemp)
trap 'rm -f "$log"' EXIT
pnpm -s --filter @deshkit/docs site >"$log" 2>&1 &
site=$!
status=0
node tools/docs-test.mjs --php || status=1
node tools/examples-test.mjs || status=1
wait "$site" || { cat "$log"; exit 1; }
node tools/site-check.mjs || status=1
exit $status
