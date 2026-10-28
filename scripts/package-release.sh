#!/usr/bin/env bash
set -euo pipefail

# Run after the checked build on a CI runner. The output directory must not exist.
if [[ $# -ne 1 || -z ${RELEASE_REVISION:-} || ! ${RELEASE_REVISION} =~ ^[0-9a-f]{40}$ ]]; then
  echo 'Usage: RELEASE_REVISION=<40-character commit SHA> scripts/package-release.sh <new-output-directory>' >&2
  exit 1
fi
root=$(cd "$(dirname "$0")/.." && pwd)
out=$1
mkdir "$out"
out=$(cd "$out" && pwd)
mkdir -p "$out/apps/api" "$out/apps/web" "$out/packages/contracts" "$out/scripts"
cp "$root/package.json" "$root/package-lock.json" "$out/"
cp "$root/apps/api/package.json" "$out/apps/api/"
cp "$root/apps/web/package.json" "$out/apps/web/"
cp "$root/packages/contracts/package.json" "$out/packages/contracts/"
cp -R "$root/apps/api/dist" "$root/apps/api/drizzle" "$out/apps/api/"
mkdir "$out/apps/api/scripts"
cp "$root/apps/api/scripts/admin-access.mjs" "$root/apps/api/scripts/retention-purge.mjs" "$out/apps/api/scripts/"
cp -R "$root/apps/web/dist" "$out/apps/web/"
cp -R "$root/packages/contracts/dist" "$out/packages/contracts/"
cp "$root/scripts/migrate-release.mjs" "$out/scripts/"
mkdir -p "$out/infra/postgres" "$out/infra/nginx" "$out/infra/production" "$out/infra/systemd"
cp "$root/infra/postgres/10-create-app-role.sh" "$out/infra/postgres/"
cp "$root/infra/nginx/aaspaas.conf.example" "$out/infra/nginx/"
cp "$root/infra/production/compose.yaml" "$root/infra/production/backup.sh" \
  "$root/infra/production/api.env.example" "$root/infra/production/admin.env.example" \
  "$root/infra/production/postgres.env.example" "$out/infra/production/"
cp "$root/infra/systemd/aaspaas-api.service" "$out/infra/systemd/"
printf '%s\n' "$RELEASE_REVISION" > "$out/REVISION"
# Workspaces are linked in this directory; no secrets, .env files or source maps of env files are copied.
(cd "$out" && npm ci --omit=dev --ignore-scripts --no-audit --no-fund)
(cd "$out" && node --input-type=module -e "await import('@aaspaas/contracts'); await import('@nestjs/core'); await import('pg'); await import('drizzle-orm/node-postgres/migrator')")
