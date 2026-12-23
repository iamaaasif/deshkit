#!/usr/bin/env bash
# Build everything that a release publishes, into build/release. Publishes nothing. Needs: pnpm install, uv.
set -euo pipefail
cd "$(dirname "$0")/.."
out=$PWD/build/release
rm -rf "$out"
mkdir -p "$out"/{npm,python,data}
node tools/version.mjs --check
node tools/licences.mjs --check
(cd pipeline && uv run -q deshkit-pipeline release "$@")
pnpm -s build >/dev/null
for package in js boundaries mcp; do
  (cd "packages/$package" && pnpm pack --pack-destination "$out/npm" >/dev/null)
done
(cd packages/python && uv build -q --out-dir "$out/python")
rm -f "$out/python/.gitignore"
version=$(cat data/VERSION)
cp "build/deshkit-data-$version.zip" "build/deshkit-data-$version.zip.sha256" "$out/data/"
(cd "$out" && find . -type f ! -name SHA256SUMS -printf '%P\n' | sort | xargs sha256sum >SHA256SUMS)
cat "$out/SHA256SUMS"
