#!/usr/bin/env bash
# Mutation testing of the PHP library with Infection. At least 70% of the changes must make a test fail.
# It takes a long time, so CI runs it once a week. Needs the image of tools/php.Dockerfile, for coverage.
# Usage: tools/mutation-test.sh [options of infection], such as --filter=src/Calendar.php
set -euo pipefail
cd "$(dirname "$0")/.."
tool=.tmp/infection
if [ ! -x "$tool/vendor/bin/infection" ]; then
  mkdir -p "$tool"
  echo '{ "require": { "infection/infection": "^0.32" }, "config": { "allow-plugins": false, "platform": { "php": "8.2.0" } } }' >"$tool/composer.json"
  tools/php.sh "$tool" composer update --quiet --no-interaction
fi
export PHP_IMAGE=${PHP_IMAGE:-deshkit-php:8.2}
exec tools/php.sh packages/php php -d memory_limit=1500M -d pcov.directory=src "/repo/$tool/vendor/bin/infection" \
  --threads="${THREADS:-3}" --no-progress --no-interaction --only-covering-test-cases "$@"
