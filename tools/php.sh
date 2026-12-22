#!/usr/bin/env bash
# Run a command in the PHP container as the current user, with the repo mounted. PHP_VERSION picks the image.
# PHP_IMAGE is another image, and DOCKER_ARGS more options for docker, such as '--network x -e A=b'.
# Usage: tools/php.sh packages/php vendor/bin/phpunit
set -euo pipefail
root=$(cd "$(dirname "$0")/.." && pwd)
dir=$1
shift
image=${PHP_IMAGE:-php:${PHP_VERSION:-8.2}-cli}
[ "$1" = composer ] && image=composer:2
# The limits keep a shared machine usable while the checks run.
exec docker run --rm --init --cpus 3 --memory 2g -u "$(id -u):$(id -g)" -e HOME=/tmp -e COMPOSER_HOME=/tmp/composer \
  ${DOCKER_ARGS:-} -v "$root:/repo" -w "/repo/$dir" "$image" "$@"
