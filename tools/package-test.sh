#!/usr/bin/env bash
# Install each built package in an empty folder, the way a user would, and use it.
# Needs: pnpm build. Usage: tools/package-test.sh [js|python|php]...
set -euo pipefail
root=$(cd "$(dirname "$0")/.." && pwd)
dir=$(mktemp -d)
trap 'rm -rf "$dir"' EXIT

js() {
  for package in js boundaries mcp; do
    cd "$root/packages/$package"
    pnpm pack --pack-destination "$dir" >/dev/null
  done
  for file in "$dir"/*.tgz; do
    pnpm exec publint --strict "$file" >"$dir/publint.txt" || { cat "$dir/publint.txt"; exit 1; }
    # Not checked for node10, a way of finding files that knows no "exports". Node.js 12 and later do.
    local profile=node16
    case $file in *mcp*) profile=esm-only ;; esac
    pnpm exec attw "$file" --profile "$profile" --exclude-entrypoints data --format ascii >"$dir/attw.txt" ||
      { cat "$dir/attw.txt"; exit 1; }
  done
  mkdir "$dir/js" && cd "$dir/js"
  npm init -y >/dev/null
  npm install --silent --no-audit --no-fund "$dir"/*.tgz
  node -e "const d = require('deshkit'); if (d.getPlace('2019').nameEn !== 'Cumilla') process.exit(1)"
  node --input-type=module -e "import { toBanglaDate } from 'deshkit/calendar'; import { children } from 'deshkit/geo/full'; if (toBanglaDate('2026-04-14').day !== 1 || !children('up-20190040').length) process.exit(1)"
  node -e "if (!require('@deshkit/boundaries').placeAt(23.81, 90.41).startsWith('cc-')) process.exit(1)"
  node -e "if (!require('@deshkit/boundaries/data/districts.small.json').arcs) process.exit(1)"
  [ "$(npx deshkit words 5)" = Five ]
  node "$root/packages/mcp/test/smoke.mjs" "$dir/js/node_modules/@deshkit/mcp/dist/bin.mjs"
  echo "js: installed and works; packed kB: $(du -k "$dir"/*.tgz | sed "s#$dir/##" | tr '\n' ' ')"
}

python() {
  cd "$root/packages/python"
  uv build -q --out-dir "$dir/dist"
  uvx -q twine check --strict "$dir"/dist/*
  for file in "$dir"/dist/*.whl "$dir"/dist/*.tar.gz; do
    uv venv -q --clear "$dir/venv"
    uv pip install -q --python "$dir/venv" "$file"
    local bin=$dir/venv/bin
    [ -d "$bin" ] || bin=$dir/venv/Scripts # on Windows, which also ends its lines with \r
    [ "$("$bin/deshkit" words 5 | tr -d '\r')" = Five ]
    "$bin/python" -c "import deshkit; assert deshkit.search_places('ctg')[0].place.id == 'dv-20'"
  done
  printf 'import deshkit\nx: str = deshkit.get_place("2019").name_en\n' >"$dir/typed.py"
  uvx -q --with "$(ls "$dir"/dist/*.whl)" mypy --strict "$dir/typed.py"
  echo "python: wheel and sdist install and work, $(du -k "$dir"/dist/*.whl | cut -f1) kB wheel"
}

php() {
  # The PHP container sees only the repo, so the empty folder is inside it.
  local app="$root/.tmp/php-app"
  rm -rf "$app" && mkdir -p "$app"
  cat >"$app/composer.json" <<'JSON'
{
  "repositories": [
    {
      "type": "path",
      "url": "../../packages/php",
      "options": { "symlink": false, "versions": { "deshkit/deshkit": "1.0.0" } }
    }
  ],
  "require": { "deshkit/deshkit": "1.0.0" }
}
JSON
  "$root/tools/php.sh" .tmp/php-app composer update --quiet --no-interaction
  "$root/tools/php.sh" .tmp/php-app php -r 'require "vendor/autoload.php"; if (Deshkit\Deshkit::getPlace("2019")->nameEn !== "Cumilla") exit(1);'
  rm -rf "$app"
  echo "php: installs and works"
}

for package in "${@:-js}"; do "$package"; done
