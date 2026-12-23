#!/usr/bin/env bash
# Test the Laravel package with one version of PHP and Laravel, in a copy, so that several can run side by side.
# Usage: tools/laravel-test.sh [PHP] [Laravel]   for example: tools/laravel-test.sh 8.5 13
# With MYSQL=1 only the database tests run, on a MariaDB server. That needs the image of tools/php.Dockerfile.
set -euo pipefail
cd "$(dirname "$0")/.."
export PHP_VERSION=${1:-8.2}
laravel=${2:-12}
app=.tmp/laravel-$PHP_VERSION-$laravel
mkdir -p "$app"
# vendor/ and the lock file stay from the last time, which makes the next run quick.
find "$app" -mindepth 1 -maxdepth 1 ! -name vendor ! -name composer.lock ! -name '.*cache*' -exec rm -rf {} +
tar -C packages/laravel --exclude=vendor --exclude=composer.lock -cf - . | tar -C "$app" -xf -
sed -i 's#"\.\./php"#"../../packages/php"#' "$app/composer.json"
run() { tools/php.sh "$app" "$@" 2>&1 | grep -v -i 'tini\|zombie' || return "${PIPESTATUS[0]}"; }
run composer config platform.php "$PHP_VERSION.0"
[ -d "$app/vendor" ] || run composer update --quiet --no-interaction --with "laravel/framework:^$laravel"
run composer dump-autoload --quiet
if [ "${MYSQL:-}" ]; then
  name=deshkit-mysql-$$
  trap 'docker rm -f "$name" >/dev/null 2>&1' EXIT
  docker run -d --name "$name" --memory 512m --tmpfs /var/lib/mysql -e MARIADB_ROOT_PASSWORD=test \
    -e MARIADB_DATABASE=test mariadb:11.4 >/dev/null
  for _ in $(seq 60); do docker exec "$name" healthcheck.sh --connect --innodb_initialized >/dev/null 2>&1 && break || sleep 1; done
  export PHP_IMAGE=deshkit-php:$PHP_VERSION DOCKER_ARGS="--network container:$name -e TEST_MYSQL_HOST=127.0.0.1"
  run vendor/bin/phpunit --filter DatabaseTest | tail -40
  exit
fi
logs=$(mktemp -d)
trap 'rm -rf "$logs"' EXIT
run vendor/bin/phpunit >"$logs/tests" &
tests=$!
run vendor/bin/phpstan analyse --no-progress --memory-limit=1G >"$logs/types" &
types=$!
run vendor/bin/php-cs-fixer check --show-progress=none >"$logs/style" &
style=$!
status=0
wait $tests || status=1
wait $types || status=1
wait $style || status=1
tail -40 "$logs/tests"
grep -v '^ *$' "$logs/types" | tail -60
tail -30 "$logs/style"
exit $status
