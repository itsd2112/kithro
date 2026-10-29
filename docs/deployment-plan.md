# Deployment plan — first adult pilot

Prepared 27 October 2026. Planning only: the owner has purchased kithro.in; no server or deployment has been created. Monthly hosting budget and provider are not yet confirmed.

## Recommended starting architecture

Use one India-region virtual server and one public HTTPS origin. Start with one API process, matching the current process-local login limiter. A 2 GB server is a pilot starting point to validate with load measurements, not a capacity guarantee.

```mermaid
flowchart TD
  U[Browser] -->|HTTPS| N[Nginx on host]
  N --> W[Built React static files]
  N -->|127.0.0.1:3001 /api| A[NestJS API under systemd]
  A -->|Loopback only| P[PostgreSQL 18 in Docker]
  P -. encrypted dumps .-> B[Restricted off-server backup storage]
```

This follows the existing Nginx template without introducing a container-proxy trust mismatch: Nginx and the API both run on the host, the API binds to loopback, and PostgreSQL is published only on loopback. `TRUSTED_PROXY_CIDRS=127.0.0.1` applies to that exact topology. Revisit it if a CDN, containerized API or managed ingress is introduced.

The static web files and API share the same domain, with `/api` proxied internally. Preserve `VITE_API_BASE_URL=/api`; do not split the frontend and API across unrelated domains for this first release. Use a new production database, separate credentials and fresh production sign-ins; do not copy local QA accounts or sessions.

A single server is less expensive, but server maintenance, database operations and recovery remain the operator's responsibility. One host failure can affect both the app and database. An off-server backup and restore test are required before inviting real users.

## Hosting comparison (28 October 2026)

The existing runbook expects a Linux VM with a public IPv4 address, Node.js on the host, host Nginx, and PostgreSQL in Docker. The following are base prices, not total bills; taxes, exchange fees, off-server backups, snapshots and excess usage may add costs. Confirm region, stock and checkout prices before ordering.

- [DigitalOcean Basic Droplet](https://www.digitalocean.com/pricing/droplets): 2 GiB RAM, 1 vCPU and 50 GiB SSD for $12/month. Bangalore is listed as a location. The server is unmanaged.
- [AWS Lightsail Linux with public IPv4](https://docs.aws.amazon.com/lightsail/latest/userguide/amazon-lightsail-bundles.html): 2 GB RAM, 2 vCPUs and 60 GB SSD for $12/month. Mumbai is listed in [Lightsail pricing](https://aws.amazon.com/lightsail/pricing/); its transfer allowance is reduced relative to the generic bundle. Confirm instance availability in the console.

Either fits the existing topology; 2 GB is a starting assumption, not a load-tested capacity. Prefer DigitalOcean for the existing runbook unless the owner prefers AWS. Do not provision paid services until the owner selects a provider and accepts the actual cost. Use one canonical origin, https://kithro.in, and register https://kithro.in/api/auth/google/callback with the production Google OAuth client.

## Cost reference, pending budget approval

- DigitalOcean's published Basic plan is **$12/month for 2 GiB RAM, 1 vCPU and 50 GiB SSD**, before applicable taxes and extras. Bangalore (`blr1`) is an available India region; confirm this specific plan's stock at provisioning. Sources: [Droplet pricing](https://www.digitalocean.com/pricing/droplets), [regions](https://docs.digitalocean.com/platform/regional-availability/).
- Domain registration and renewal are separate yearly costs. The owner purchased kithro.in; confirm the renewal price and registrar terms before renewal.
- PostgreSQL will be self-hosted on the same VM initially, avoiding a separate managed-database subscription. This does not include database administration effort.
- Backup storage, backup transfers and any snapshots are additional. Pick the provider, region, encryption, retention and a cost cap explicitly. Usage-based S3 is one candidate; [AWS pricing](https://aws.amazon.com/s3/pricing/) lists separate storage/request/transfer charges. Do not assume backups are included in the VM price.
- INR charges depend on the billing exchange rate, payment fees and applicable taxes. Do not treat $12 as the final all-in monthly bill. Promotional credits are not part of the ongoing cost estimate.

Budget below this reference may justify a different provider or a temporary test-only environment. No provider or paid plan is locked yet.

## Deployment sequence

1. **Choose hosting and budget.** The owner purchased kithro.in. Choose the VM and backup provider/region only after the spending limit is confirmed.
2. **Prepare deployable files locally.** A systemd API unit, production PostgreSQL configuration, release packaging, an encrypted local backup script and a deployment/rollback runbook are prepared. Independent backup storage and deletion-aware production recovery remain to be configured. See `production-runbook.md`.
3. **Build through CI.** Use the existing checks and PostgreSQL integration suites. Build frontend/API artifacts on a CI runner, rather than compiling on the small production VM. The manually triggered CI workflow now produces a checked release artifact; deployment to a host remains manual. Agree which branch/tag is the release source.
4. **Provision and configure host.** Install the required Node 24 runtime, Docker and Nginx; create a restricted deploy user, service restart/log limits and necessary firewall rules. Bind API/database ports privately. Add DNS and HTTPS for one canonical public domain.
5. **Configure production data/auth.** Create separate production database/app credentials, run real migrations, and configure production Google OAuth with the exact canonical `/api/auth/google/callback` URL. Keep migration credentials separate from the API role. Provision the moderator only after the operator signs in to the production environment.
6. **Set up operations.** Configure billing alerts, health/readiness monitoring, certificate-renewal checks, disk/memory alerts, off-server backups and recovery. Decide backup frequency/expiry and acceptable data loss/recovery time. Configure a durable deletion record outside the snapshots being restored and rehearse deletion-aware recovery; the current local drill uses a fixture list and is not that production system.
7. **Acceptance testing.** Test real Google login/logout, Secure/HttpOnly/SameSite cookies, exact-Origin/CSRF checks and proxy client limits on the final HTTPS URL. Check mobile keyboards, locations, profiles, requests/chat, group creation/join/chat, reporting and moderation, policy direct refresh and account deletion using isolated test accounts. Test actual Android/iPhone devices and interrupted networks. Exercise an isolated restore and rollback.
8. **Small controlled pilot.** Invite a small adult test audience after the corresponding policy/operational gates are resolved. Measure active chat polling, API latency, memory, DB connections and disk use. Resize or split the database only after measurements justify it; do not infer capacity from registered-user count alone.

## Before public signup

Final Privacy/Terms/Guidelines, grievance handling, retention/provider disclosures and the age-assurance decision remain pending as recorded in `first-release-checklist.md` and `policies/launch-decisions.md`. Deploying a private test environment does not make these complete. Keep policy previews explicitly marked until final text and associated behavior are approved.

No new large social features, Kubernetes, multiple API replicas or separate cache service are proposed for the first deployment. Existing PostgreSQL sessions and HTTP chat polling remain in use.
