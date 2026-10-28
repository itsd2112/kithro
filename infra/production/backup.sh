#!/usr/bin/env bash
set -euo pipefail
umask 077

# A local encrypted snapshot is only the first step; copy it to independent storage.
if [[ $# -ne 2 || ! -d $1 || ! -r $2 ]]; then
  echo 'Usage: backup.sh <existing-private-backup-directory> <age-recipient-file>' >&2
  exit 1
fi
if ! command -v age >/dev/null; then
  echo 'age is required to encrypt backups.' >&2
  exit 1
fi
backup_dir=$1
recipient_file=$2
tmp=$(mktemp "$backup_dir/.aaspaas-backup.XXXXXXXX")
trap 'rm -f "$tmp"' EXIT

docker compose --env-file /etc/aaspaas/postgres.env \
  -f /srv/aaspaas/current/infra/production/compose.yaml \
  exec -T postgres sh -c 'exec pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc --no-owner --no-acl' \
  | age -R "$recipient_file" > "$tmp"
# mktemp gives the completed snapshot a unique name; never overwrite an older backup.
final="$backup_dir/aaspaas-$(date -u +%Y%m%dT%H%M%SZ)-${tmp##*.}.dump.age"
ln "$tmp" "$final"
rm "$tmp"
trap - EXIT
printf 'Encrypted backup written to %s\n' "$final"
