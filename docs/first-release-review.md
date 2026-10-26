# First release review

Reviewed on 27 October 2026, at commit `a16ea42`.

## Verdict

The implemented feature scope is sufficient for the first adult pilot. Local automated checks pass. Public release is not ready until the launch blockers below are resolved and production behavior is verified. Adding another large social feature is not the next priority.

This review changes documentation only. It does not publish policies, deploy the app or verify legal compliance.

## Findings and launch blockers

### 1. Configure trusted proxy handling before deploying behind a reverse proxy

Priority: high for a deployment that forwards multiple users through the same proxy address.

`apps/api/src/bootstrap.ts` does not configure Express trusted proxies. `AuthController.google` passes `req.ip` to `AuthService.startLogin`, which permits ten attempts per IP per ten minutes. With the default Express settings, upstream users behind one proxy can share its socket IP and therefore one allowance.

Reproduction: an isolated Express/AuthService HTTP test sent eleven requests with eleven distinct forwarded client addresses. The results were ten successful starts followed by HTTP 429. No real Google calls or account creation were involved.

Required action: determine the actual proxy topology, configure only its trusted addresses/hops, and verify that distinct clients receive independent limits while untrusted forwarded headers cannot spoof client identity. Multiple API replicas also need a deliberate shared or edge rate-limit strategy; the present login counter is process-local.

### 2. Support and policy documents are not reachable from the app

Priority: required before public signup.

`apps/web/src/components/SignInDialog.tsx` and `AccountSettings.tsx` do not expose the confirmed support email or public Privacy/Terms/Guidelines pages. The policies remain intentionally unpublished working drafts under `docs/policies/`. Reporting content to moderators exists, but it does not replace a general support/privacy contact.

Required action: add an accessible Help/Contact entry using `aaspaas.hello@gmail.com`, finalize the exact personal operator name and grievance process, review the policy content, and publish/link the final pages from sign-in and Settings. Decide what notice/acceptance records are appropriate for the final flow. Do not describe the existing age checkbox as acceptance of unpublished terms.

### 3. Resolve retention and recovery decisions before public deletion promises

Priority: required before public release; a known operational/policy gap.

Account deletion and report cleanup pass their technical tests. However, the current hard-delete behavior and ninety-day moderation cleanup are implementation defaults. The project has not completed the applicability review or configured an approved retention/legal-hold schedule, production backup expiry, or a tested restore process respecting completed deletion requests.

Required action: resolve the record-specific retention decisions and align implementation, policy text and backup/restore operations. This review does not make a new legal determination; unresolved questions are already documented in `docs/policies/launch-decisions.md`.

### 4. Verify production authentication and native-device flows

Priority: required before inviting public users.

Local Vite development proxies `/api`; production hosting is not yet configured. OAuth callback host, frontend API routing, HTTPS, secure cookies, session expiry and CSRF must be tested together on the actual production domains. The session cookie uses SameSite=Lax, so unrelated frontend/API sites must not be assumed to behave like the local same-origin proxy.

Required action: choose the deployment topology, verify real Google login on the deployed URLs, configure production secrets and migrations, test backup recovery/monitoring, and run Android/iPhone tests including slow/interrupted connections. A desktop Chrome viewport test is not native-device verification.

## Improvements that can follow without expanding scope

- Reduce the header wordmark payload: `aaspaas-wordmark.webp` is 336.69 kB in the production build despite being displayed at 160 × 54 CSS pixels. Preserve the approved visual design while preparing a suitable smaller asset.
- The main JavaScript chunk is 656.80 kB, about 185.64 kB gzip, and triggers Vite's size warning. Measure startup on a typical low-cost Android device before deciding whether further splitting is necessary. This warning alone is not a failed build.
- Review English/Hindi wording with local residents and seed a few real communities with their organizers. Keep example communities visibly identified as examples.
- The 18+ policy uses self-declared birthdays. It is not identity or age verification; decide the appropriate assurance approach before making stronger claims.

## Scope already present

- Google sign-in, private birthday and optional gender, profile editing and logout.
- English/Hindi choice and light/dark/system appearance settings.
- Adult opt-in discovery by locality and interests, mutual connection requests, block/unblock and private text chat.
- Searchable, paginated connections, including the 205-connection integration scenario.
- Group creation, membership, My groups and member-only text chat.
- Reports for people/groups/messages and role-gated moderation with reversible actions.
- Account deletion, session revocation and tested technical cleanup behavior.

No new event-booking, media uploads, calls, stories, payments or dating-style feature is needed to evaluate this pilot.

## Verification performed

- `npm run check`: build, lint, 33 API tests, 33 frontend tests and formatting passed. Vite emitted the bundle-size warning noted above.
- PostgreSQL integration suites passed: `auth:smoke`, `groups:smoke`, `people:smoke`, `moderation:smoke`, `deletion:smoke`.
- Local Chrome checks passed: English/Hindi sign-in age confirmation, mandatory birthday in the main form, underage/missing-age errors and focus, legacy-account onboarding, Settings/deletion access, adult profile and mobile-width layout.
- The proxy limiter reproduction above confirmed the conditional deployment issue.
- Temporary QA accounts were removed by the integration/browser cleanup routines. No real user profiles were intentionally edited.

Google provider exchange is stubbed in automated authentication checks. A fresh real Google sign-in, deployed infrastructure, native devices, a backup restore drill, security penetration testing and legal review are not covered by these results.

## Recommended next sequence

1. Add Help/Contact and finalize the remaining operator/policy/retention decisions.
2. Prepare the deployment topology and trusted proxy configuration.
3. Deploy a staging environment and verify real OAuth, cookies, migrations, monitoring and backup recovery.
4. Run native-device testing, then invite a small adult Dhampur pilot and track where onboarding or first conversations fail.

## Remediation on 27 October 2026

- Added explicit trusted-proxy CIDR configuration and regression tests covering independent client limits, per-client exhaustion and spoofed forwarding chains. Local defaults still trust no proxies. Actual ingress addresses must be supplied at deployment; process-local limits still assume one API replica.
- Added same-origin production OAuth/frontend validation and a single-host Nginx template. No actual production TLS endpoint has been configured or verified.
- Added accessible Help/contact and direct English/Hindi privacy, terms and guidelines preview URLs from sign-in, Settings and the footer. Operator **Deepak Kumar** is now confirmed. Final policies are still explicitly previews because grievance/retention/provider decisions remain unresolved.
- Added a real isolated migration/dump/restore drill with post-snapshot deletion reconciliation and session invalidation, included in CI. The drill passed locally. Production scheduled backups, durable deletion records and provider recovery tests remain outstanding.
- Resampled the existing approved wordmark from 2172 × 724 to 480 × 160, reducing it from 336.69 kB to 16.11 kB. No color or logo redesign was introduced.
- Split the app and information-page loading. The largest chunk is now 497.47 kB (146.84 kB gzip), below the existing warning threshold. This improves asset delivery/cache granularity; it does not claim native-device performance validation.

The remaining work depends on final policy decisions and selected hosting/native devices; see [deployment and recovery](deployment-and-recovery.md).

Post-fix verification: 36 API tests and 35 frontend tests passed. Help and policy preview checks also passed in Chrome: sign-in dialog preservation, correct email/operator, direct URL refresh, English/Hindi persistence, Settings links and 320–1140px layouts. Real provider/native-device checks remain pending.
