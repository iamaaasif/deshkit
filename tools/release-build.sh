#!/usr/bin/env bash
# Build everything that a release publishes, into build/release. Publishes nothing. Needs: pnpm install, uv.
# The data file has a list of what changed since the last version tag. --from <tag> compares with another one.
set -euo pipefail
cd "$(dirname "$0")/.."
out=$PWD/build/release
rm -rf "$out"
mkdir -p "$out"/{npm,python,data}
node tools/version.mjs --check
node tools/licences.mjs --check
if [ $# = 0 ]; then
  this=v$(node -p "require('./packages/js/package.json').version")
  last=$(git describe --tags --abbrev=0 --match 'v*' --exclude "$this" 2>/dev/null || true)
  [ -z "$last" ] || set -- --from "$last"
fi
echo "data compared with: ${2:-nothing, this is the first release}"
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
