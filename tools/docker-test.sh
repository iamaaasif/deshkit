#!/usr/bin/env bash
# Build the API image and check that it runs as it should: small, not root, read-only, and fast on one processor.
set -euo pipefail
cd "$(dirname "$0")/.."
DOCKER_BUILDKIT=${DOCKER_BUILDKIT:-0} docker build -q -f api/server/Dockerfile -t deshkit-api:test . >/dev/null
# Unpacked. What is downloaded is about a third of it.
size=$(docker image ls deshkit-api:test --format '{{.Size}}' | sed 's/B$//' | numfmt --from=si --to-unit=1M)
name=deshkit-api-test-$$
trap 'docker rm -f $name >/dev/null 2>&1' EXIT
docker run -d --name $name --cpus 1 --memory 256m --read-only --cap-drop ALL --security-opt no-new-privileges \
  -e RATE_LIMIT=0 -e LOG=off -p 127.0.0.1::8080 $@ deshkit-api:test >/dev/null
address=http://$(docker port $name 8080/tcp | head -1)
for _ in $(seq 40); do curl -sf "$address/healthz" >/dev/null && break || sleep 0.25; done
curl -sf "$address/v1/districts/ds-2019.json" | grep -q Cumilla
curl -sf "$address/openapi.json" | grep -q '"openapi":"3.1'
user=$(docker exec $name id -u)
echo "image $size MB, user $user, $(docker exec $name node --version)"
[ "$size" -le 120 ] && [ "$user" != 0 ]
node tools/load-test.mjs "$address" 200 20
