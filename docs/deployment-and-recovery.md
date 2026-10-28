# Deployment and recovery preparation

Status: local preparation, not a deployed production service. The owner has purchased kithro.in. No hosting account, server or live backup policy is created by these changes.

## Release asset build

Run `npm run build` from the repository root. The web build uses `apps/web/scripts/build.mjs` to set the frontend process to production before Vite loads the shared `.env`; that file commonly sets the API to development for local work. The wrapper does not edit `.env` or change the running API environment. A Vite build guard rejects a non-production runtime. The development-only preview label is excluded from release assets. This is separate from configuring `NODE_ENV=production` for the deployed API.

## Supported first-release topology

Use one public HTTPS origin, with `/api` reverse-proxied to the private API. For example:

```dotenv
NODE_ENV=production
WEB_ORIGIN=https://your-domain.example
GOOGLE_REDIRECT_URI=https://your-domain.example/api/auth/google/callback
API_HOST=127.0.0.1
API_PORT=3001
TRUSTED_PROXY_CIDRS=127.0.0.1
VITE_API_BASE_URL=/api
```

The proxy value above applies only when an internet-facing Nginx on the same host connects to the API over IPv4 loopback. For managed ingress, containers or CDNs, use the actual reviewed proxy addresses/CIDRs instead. Never copy loopback trust into a topology where it does not apply, trust every sender, or blindly trust a hop count. Keep the API inaccessible directly from the internet. An attacker must not be able to impersonate a trusted proxy.

Production validation rejects missing proxy CIDRs and different frontend/OAuth callback origins. This first release deliberately uses same-origin cookies and routing instead of depending on cross-site cookie availability. Keep Google credentials and database secrets outside `VITE_` variables. Rebuild the frontend after changing its public API base.

See `infra/nginx/aaspaas.conf.example` for single-host HTTPS, forwarded-header replacement, API no-cache behavior, hashed-asset caching and SPA fallback for direct policy/help URLs. It is a template: replace the example domain/certificates/root and run `nginx -t` on the chosen host before activation. It has not been tested against an actual production TLS endpoint.

The login limiter is per process. Start the pilot with one API replica. Before scaling horizontally, provide a shared or ingress-level limit with the same trusted client identity. The existing database-backed message, request, group and report quotas remain separate controls.

## Local recovery drill

Run after the local PostgreSQL service and migrations are ready:

```sh
npm run build
npm run recovery:smoke
```

The drill requires the existing local Docker PostgreSQL service and an admin URL whose host is local. It refuses production mode and remote database hosts. It creates two uniquely named `aaspaas_recovery_*` databases, applies the real migrations to one, seeds only QA data, takes a real `pg_dump` custom-format snapshot and restores it with `pg_restore` to the other. The snapshot is held in process memory, not written into the repository.

The fixture deliberately deletes an account after the snapshot. After restoring, it reconciles an external fixture list through the real deletion service before considering the restored database usable. It verifies that the deleted account, its owned group and authored shared-group messages are removed while another account and its messages survive. Restored sessions/login transactions are revoked. Both generated databases are dropped in `finally`; the configured application database is never a restore/drop target.

This proves the local mechanics with a fixture deletion list. It does **not** create an independently durable production deletion journal, legal-hold system or scheduled backup service. These must be designed for the chosen infrastructure and final retention decisions.

## Production recovery procedure to configure and rehearse

1. Choose backup provider/location, encryption, restricted operator access, expiry, backup frequency and acceptable recovery time/data-loss targets. Confirm them in the public privacy notice after review.
2. Keep a minimal, access-controlled record of completed deletion requests outside the snapshots being restored, according to the reviewed retention/legal-hold decisions. Do not rely on an in-memory QA fixture list or a journal stored only in the same snapshot.
3. Restore into a new isolated database with traffic and background jobs disabled. Never overwrite the live database as a recovery experiment.
4. Apply the matching migration version and reconcile all deletions completed after the snapshot, including owned groups and authored messages. Apply any reviewed preservation/hold rules. Revoke restored sessions and OAuth transactions so old credentials do not regain access.
5. Verify preserved accounts, message ordering, moderation restrictions and deletion reconciliation. Run functional checks against the isolated restore. Only then switch traffic, with an explicit rollback plan that also respects completed deletions.
6. Verify backup expiry and disposal of the old database according to the final schedule. Record the drill result without retaining unnecessary user content in logs.

## Production acceptance checks

- Verify real Google login/callback/logout and `Secure`, HttpOnly, SameSite session cookies on the final domain.
- Verify exact-Origin/CSRF rejection, independent client login limits through the actual ingress, and spoofed forwarding-header rejection.
- Run migrations with admin credentials; run the API with the restricted app role.
- Check `/api/health` and `/api/ready`, and configure alerts for downtime, database failures and retention-job failures without logging OAuth codes, cookies, message bodies or database URLs.
- Open each information URL directly and refresh it. Confirm Help email and English/Hindi copy; replace policy previews only when final retention/grievance/provider details are complete.
- Test real Android/iPhone browsers: keyboard, dropdowns, group join, request/accept/chat, logout, expired sessions, slow/lost responses and account deletion uncertainty.
- Keep hosting/domain, a real restore drill on the selected provider, final policy/retention review and resident pilot testing marked pending until actually completed.
