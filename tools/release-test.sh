#!/usr/bin/env bash
# A trial release that nobody else can see. Publishes to a registry on this computer and to local Git repositories, and
# installs from there the way a user would. Usage: tools/release-test.sh [npm] [python] [php]
# Needs: tools/release-build.sh, Docker.
set -euo pipefail
cd "$(dirname "$0")/.."
root=$PWD
version=$(node -p "require('./packages/js/package.json').version")
# npm and Composer keep a pre-release away from everyone who did not ask for one.
case $version in *-*) tag=next stability=RC ;; *) tag=latest stability=stable ;; esac
mkdir -p .tmp
dir=$(mktemp -d "$root/.tmp/release-XXXXXX")
name=deshkit-registry-$$
trap 'docker rm -f "$name" >/dev/null 2>&1; rm -rf "$dir"' EXIT

npm_test() {
  # Our packages only exist here. Everything else comes from npm.
  cat >"$dir/verdaccio.yaml" <<'YAML'
storage: /tmp/storage
uplinks: { npmjs: { url: https://registry.npmjs.org/ } }
packages:
  deshkit: { access: $all, publish: $all }
  '@deshkit/*': { access: $all, publish: $all }
  '**': { access: $all, proxy: npmjs }
log: { type: stdout, level: warn }
YAML
  docker run -d --name "$name" --memory 512m --cpus 1 -p 127.0.0.1::4873 \
    -v "$dir/verdaccio.yaml:/verdaccio/conf/config.yaml:ro" verdaccio/verdaccio:6@sha256:f403915a0c8b3e943cb81ca590c265baf6b5ca016d8e83233b7f53a66a99423b >/dev/null
  local address
  address=http://$(docker port "$name" 4873/tcp | head -1)
  for _ in $(seq 60); do curl -sf "$address/-/ping" >/dev/null && break || sleep 0.5; done
  mkdir "$dir/npm" && cd "$dir/npm"
  # This .npmrc is the only one that counts, so a real login on this computer is never used.
  printf 'registry=%s/\n//%s/:_authToken=trial\n' "$address" "${address#http://}" >.npmrc
  export NPM_CONFIG_USERCONFIG=$dir/npm/.npmrc NPM_CONFIG_CACHE=$dir/npm-cache
  for file in "$root"/build/release/npm/deshkit-[0-9]*.tgz "$root"/build/release/npm/deshkit-boundaries-*.tgz \
    "$root"/build/release/npm/deshkit-mcp-*.tgz; do
    npm publish "$file" --registry "$address/" --access public --tag "$tag" --provenance=false >/dev/null 2>"$dir/npm.txt" ||
      { cat "$dir/npm.txt"; return 1; }
  done
  npm init -y >/dev/null
  npm install --silent --no-audit --no-fund "@deshkit/mcp@$version" "deshkit@$version"
  [ "$(npx deshkit words 5)" = Five ]
  node "$root/packages/mcp/test/smoke.mjs" node_modules/@deshkit/mcp/dist/bin.mjs
  echo "npm: published here, installed and works"
}

python_test() {
  cd "$dir"
  uv venv -q venv
  uv pip install -q --python venv --no-index --find-links "$root/build/release/python" "deshkit==$version"
  [ "$(venv/bin/deshkit words 5)" = Five ]
  echo "python: installs from the built files and works"
}

php_test() {
  # As the release does it: each PHP package gets a repository of its own, with a tag.
  local app=${dir#"$root"/}/app
  mkdir "$dir/app"
  for package in php laravel; do
    git init -q "$dir/$package"
    git -C "$root" archive "HEAD:packages/$package" | tar -C "$dir/$package" -xf -
    git -C "$dir/$package" add -A
    git -C "$dir/$package" -c user.name=trial -c user.email=trial@example.invalid commit -qm trial
    git -C "$dir/$package" tag "v$version"
    # What GitHub packs for Composer. Tests and settings stay out.
    if git -C "$dir/$package" archive "v$version" | tar -t | grep -E '^(tests|phpunit|composer.lock)'; then
      echo "php: these files must not be in the $package package"
      return 1
    fi
  done
  cat >"$dir/app/composer.json" <<JSON
{
  "repositories": [{ "type": "vcs", "url": "../php" }, { "type": "vcs", "url": "../laravel" }],
  "require": { "deshkit/laravel": "^$version" },
  "minimum-stability": "$stability",
  "config": { "platform": { "php": "8.2.0" } }
}
JSON
  mkdir -p "$root/.tmp/composer"
  DOCKER_ARGS="-e COMPOSER_CACHE_DIR=/repo/.tmp/composer" "$root/tools/php.sh" "$app" composer update --quiet --no-interaction --prefer-dist 2>&1 | grep -v -i 'tini\|zombie' || true
  "$root/tools/php.sh" "$app" php -r 'require "vendor/autoload.php"; exit(Deshkit\Deshkit::getPlace("2019")->nameEn === "Cumilla" && class_exists("Deshkit\\Laravel\\DeshkitServiceProvider") ? 0 : 1);'
  echo "php: both packages install from their own repositories and work"
}

(cd build/release && sha256sum --quiet -c SHA256SUMS)
status=0
jobs=()
for part in "${@:-npm python php}"; do
  for kind in $part; do "${kind}_test" & jobs+=($!); done
done
for job in "${jobs[@]}"; do wait "$job" || status=1; done
exit $status
