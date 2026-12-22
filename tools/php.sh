#!/usr/bin/env bash
# Run a command in the PHP container as the current user, with the repo mounted. PHP_VERSION picks the image.
# Usage: tools/php.sh packages/php vendor/bin/phpunit
set -euo pipefail
root=$(cd "$(dirname "$0")/.." && pwd)
dir=$1
shift
image=php:${PHP_VERSION:-8.2}-cli
[ "$1" = composer ] && image=composer:2
exec docker run --rm --init -u "$(id -u):$(id -g)" -e HOME=/tmp -e COMPOSER_HOME=/tmp/composer \
  -v "$root:/repo" -w "/repo/$dir" "$image" "$@"
