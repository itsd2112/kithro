# Aaspaas production runbook (single-host pilot)

Status: preparation only. The owner has purchased kithro.in. No server, hosting provider, backup service, or production OAuth client is confirmed as provisioned. Public release is blocked until the decisions in `first-release-checklist.md` and `policies/launch-decisions.md` are resolved and the checks below are completed. The current 90-day report purge starts automatically in production; it is an implementation default, not an approved legal retention policy.

## Topology and prerequisites

One Linux VM with Node.js 24.11.x at `/usr/bin/node`, Docker with Compose, host Nginx and Certbot. HTTPS terminates directly at Nginx; the API and PostgreSQL listen only on IPv4 loopback. The API uses one process because login limits are process-local. Use a separate server/database and credentials from local development. No CDN or containerized API is covered by the sample proxy trust settings. Restrict network access to SSH (ideally only the operator's IP) and ports 80/443; keep 3001 and 5433 private. Use a non-root `aaspaas` service account and an operator-controlled deployment account. Review host patching, SSH access, backups, monitoring and costs with the selected provider.

## Build a release

1. Commit and push the intended source to GitHub. Run the **Check Aaspaas** workflow using its manual dispatch on the intended commit. The workflow runs checks and PostgreSQL integration tests, builds production frontend assets, packages runtime dependencies, archives them with symlinks, extracts the archive, then tests migrations and API readiness against a disposable local database. Download the matching `aaspaas-release-<commit SHA>` artifact from the trusted workflow run.
2. Verify `sha256sum -c aaspaas-release.tgz.sha256` in the download directory. A checksum detects corruption but is not independent proof of authenticity; obtain both files from the trusted CI run and verify its commit.
3. On the host, create a new root-owned release directory such as `/srv/aaspaas/releases/<commit-SHA>`. Extract the archive there; inspect `REVISION` and ensure it is the intended commit. Keep release files non-writable by the `aaspaas` service user. Never extract an untrusted archive or overlay an existing release.
4. Install the host dependencies, create `/srv/aaspaas`, `/srv/aaspaas/releases`, `/etc/aaspaas` and a system account named `aaspaas`. Set `/etc/aaspaas` to root-only access. The template service assumes `/usr/bin/node`; confirm the actual Node binary path and version before installing it.

## Secrets and database

Create `/etc/aaspaas/postgres.env`, `/etc/aaspaas/admin.env` and `/etc/aaspaas/api.env` from the examples in `infra/production`; own them as root and set mode 0600. Generate separate long random hexadecimal admin and app passwords; use them consistently in the URLs, without copying secrets into chat, Git, frontend variables or shell history. The examples use hex because arbitrary passwords need URL and environment-file escaping. The admin URL belongs only in `admin.env`, never `api.env`. Fill `api.env` with the real HTTPS origin and a dedicated production Google OAuth client ID and secret. Its callback is exactly `https://<domain>/api/auth/google/callback`; register that URI in the Google client. Never reuse a localhost client secret in production.

Set `/srv/aaspaas/current` to the new release (the release path must already exist). Start the database explicitly:

```sh
sudo docker compose --env-file /etc/aaspaas/postgres.env -f /srv/aaspaas/current/infra/production/compose.yaml up -d --wait
```

The Compose project and volume are separate from local development. Keep the selected PostgreSQL 18 image version or digest under change control and test upgrades before deploying them. PostgreSQL initializes the restricted app role only on its first empty volume; editing `postgres.env` later does **not** rotate passwords in an existing database. Plan a deliberate password rotation. The local Docker volume is not an independent backup.

Run migrations separately as root using only the admin environment:

```sh
sudo sh -c 'set -a; . /etc/aaspaas/admin.env; set +a; cd /srv/aaspaas/current; /usr/bin/node scripts/migrate-release.mjs'
```

Stop on any migration failure. Check migration compatibility before upgrading: reverting the code does not undo schema changes. Take and verify an encrypted backup and test restore before applying a production migration.

## HTTPS and API service

Point the selected domain's DNS to the VM. Obtain a certificate using the selected CA/Certbot method; HTTP challenge requires publicly reachable port 80. Replace the domain and certificate paths in `infra/nginx/aaspaas.conf.example` and install it in the host Nginx configuration. Its web root points to the current release. Run `nginx -t` before reloading. Ensure the certificate renewal mechanism and expiry alert work. The HTTP server in the template redirects to the canonical HTTPS host.

Install `infra/systemd/aaspaas-api.service` under `/etc/systemd/system`, review paths and service identity, run `systemctl daemon-reload`, then `systemctl enable --now aaspaas-api`. Nginx and API must remain on the same host for `TRUSTED_PROXY_CIDRS=127.0.0.1` to be correct. Check `/api/health`, `/api/ready`, and the systemd journal without publishing credentials or private messages. Configure independent uptime/readiness, disk, memory, certificate and backup-failure alerts; the checked-in configuration does not create an alerting service.

For later releases: build and verify a new artifact, inspect migrations for backward compatibility, back up, apply migrations, then atomically replace the `current` symlink and restart the API. Reload Nginx only if its configuration changed. Verify readiness and the key flows. Keep the previous release for rollback; switch back only when its code is compatible with the current schema. A schema rollback or restoring a database needs a separate reviewed recovery procedure, not just a symlink change. Cached frontend files from an older release may request assets absent after a switch; test upgrade/rollback with an already-open browser session before inviting users.

## Backups and deletion-aware recovery

`infra/production/backup.sh <private-local-directory> <age-recipient-file>` uses `pg_dump` and encrypts output to an age recipient; install `age` first. Test the key pair and store the decryption identity separately and securely. The script creates **only a local encrypted snapshot**, without an automatic schedule, upload, expiry or restore. It fails on dump/encryption errors and never uses plaintext temporary files. Choose independent off-server storage, region, encryption-key access, schedule, retention, cost alerts and failure notifications before real users. Copy and verify snapshots off-server and rehearse restoring them in an isolated environment.

Crucial release blocker: restoring an older snapshot can resurrect accounts and content deleted later. The local recovery smoke uses a fixture deletion list; there is **no durable production deletion journal or legal-hold process yet**. Design and test independently durable, access-controlled deletion/hold reconciliation and revocation of restored sessions before production data is accepted. Follow `deployment-and-recovery.md`; never point a restore drill at the live database.

## Pre-launch acceptance

- Confirm final policy, age assurance, support/grievance process, actual providers, retention and backup disclosures before public signups; current pages are marked previews.
- With disposable production test accounts, test Google sign-in/out, profile onboarding, group recommendations/join/chat, connections, messaging, reporting, moderation and account deletion. Verify secure cookie flags, exact-Origin/CSRF enforcement and trusted client IP behavior through the real ingress.
- After the operator signs in and completes their production profile, provision moderator access using `apps/api/scripts/admin-access.mjs` with the verified production account UUID and `DATABASE_ADMIN_URL` supplied only to that command. The local moderator account does not carry over.
- Check direct refresh of policy/help URLs, English/Hindi, Android/iPhone layouts and slow/interrupted networks. Verify backups, isolated restore, alerts, disk capacity, billing alerts and domain/certificate renewal. Record issues and fixes before inviting pilot users.
