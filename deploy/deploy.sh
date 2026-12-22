#!/usr/bin/env bash
# Runs on the VPS from /opt/gon (called by GitHub Actions, or by hand: bash deploy/deploy.sh).
# Pulls the latest images from GHCR and restarts the stack.
set -euo pipefail
cd "$(dirname "$0")/.."

compose() { docker compose -f docker-compose.yml -f deploy/docker-compose.prod.yml "$@"; }

if [ -n "${GHCR_TOKEN:-}" ]; then
  echo "$GHCR_TOKEN" | docker login ghcr.io -u "${GHCR_USER:?GHCR_USER is required with GHCR_TOKEN}" --password-stdin
fi

compose pull --quiet
compose up -d --remove-orphans --no-build
docker image prune -f >/dev/null

if [ -n "${GHCR_TOKEN:-}" ]; then
  docker logout ghcr.io >/dev/null
fi

echo "Waiting for the gateway..."
for _ in $(seq 1 40); do
  if curl -fsS http://127.0.0.1:8080/health/ready >/dev/null 2>&1; then
    echo "Healthy"
    compose ps
    exit 0
  fi
  sleep 3
done
echo "Gateway did not become healthy" >&2
compose logs --tail 80 gateway auth url >&2
exit 1
