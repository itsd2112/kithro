# Free QA deployment preparation

Goal: an isolated, temporary QA environment for the owner using Render Free and a separate Neon Free PostgreSQL project. This is not configured yet and is not suitable for public launch or real user data.

## Intended setup

- Frontend and API must appear under one HTTPS origin. The current production configuration rejects a Google callback on a different origin and the app relies on same-origin cookies. One candidate is a Render static site with an `/api/*` rewrite to a Render API web service, followed by an SPA fallback. Verify that query strings, OAuth cookies, redirects, POST bodies, response headers and both direct and proxied access behave correctly before relying on it.
- The API can optionally serve built frontend assets from `WEB_STATIC_DIR` in a single web service. This has local automated coverage, but the Render deployment and real ingress are not yet verified.
- Create a separate Neon QA database and Google OAuth client. Never use the local or production database or copy user data to QA. Store credentials only in the respective provider's secret settings; do not commit them or send them in chat.
- Start with an `onrender.com` QA hostname; leave `kithro.in` DNS unchanged. A publicly reachable hostname is not private merely because it is for QA. Use disposable test accounts and synthetic data.

## Blockers to resolve before deploying

1. For temporary QA only, `QA_UNTRUSTED_INGRESS=true` permits an `onrender.com` origin with no trusted proxy CIDRs; the API ignores forwarded client IPs and limits login by the direct proxy peer, so testers may share a limit and independent per-client limits are not guaranteed. Test behavior through Render. This is not production ingress configuration. Never copy the host-Nginx loopback settings to Render or rely on user-supplied forwarding headers.
2. Configure the single-service arrangement using `WEB_STATIC_DIR` pointing to `apps/web/dist`, set `API_HOST=0.0.0.0` and set `API_PORT` to the Render port. Verify OAuth, CSRF, cookie flags, host/origin validation and direct API access through the real ingress.
3. Set up separate migration and application database permissions where possible, TLS certificate verification, and run migrations safely against the dedicated QA database. Never run a destructive recovery or seed routine against existing databases.
4. Configure a Google OAuth client with the actual QA origin and exact callback URL. Use test users while the consent screen is in testing. Do not put client secrets in frontend variables.
5. Deploy only the intended pushed commit, run the automated checks and test login, profile, groups and chat. Record any failed flows; do not use the free QA configuration as evidence of production readiness.

## Limits and next steps

Render Free sleeps after 15 minutes idle and may take about a minute to resume. Its free PostgreSQL expires after 30 days and has no backups; the proposed database is Neon instead. Free Neon has usage and storage limits. Confirm current terms and quota before creating anything. The setup has no guaranteed uptime, backup or private access.

References: [Render Free](https://render.com/docs/free), [Render web services](https://render.com/docs/web-services), [Render rewrites](https://render.com/docs/redirects-rewrites), [Render proxy discussion](https://render.com/articles/host-pocketbase-on-render), [Neon pricing](https://neon.com/pricing).
