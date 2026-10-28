# First release checklist

The current local implementation supports Google login, profile onboarding, optional specific interests, adult opt-in people discovery, connection requests, private text chat, groups and member-only group text chat.

## Added for release preparation

- Reporting for people, groups and individual messages.
- A role-gated moderation queue with review notes, audit history and reversible actions.
- Message hiding, group closure and account suspension enforced by the API.
- Duplicate-free report retries, persistent report quotas and moderation integration checks in CI.
- Account deletion with typed confirmation, affected-group counts, atomic cleanup and a 90-day report-retention workflow; see [account deletion](account-deletion.md).
- NCR and Western UP location suggestions, shared People/Groups area filters and home-district expansion, with custom villages preserved; see [regional coverage](regional-coverage.md).
- Compact profile summary cards, section-based editing and optional category disclosures; first signup keeps required basics and broad interests only.
- English/Hindi interface and Hindi interest search, with saved preference and preserved user content; see [language support](language-and-usability.md).
- Self-declared 18+ pilot: sign-in confirmation, required private birthday, and server checks for existing accounts, groups, chat and reporting. Logout and account deletion remain accessible.
- Help/contact and English/Hindi policy preview URLs, available from sign-in, Settings and the footer. Previews remain explicitly not effective terms.
- Configurable trusted proxy CIDRs, production same-origin OAuth validation and regression checks for independent client limits/spoofed headers.
- Manual CI release artifacts, separate production PostgreSQL and API service templates, and an encrypted local backup script; see [production runbook](production-runbook.md). These do not provision infrastructure or complete off-server backups.
- Isolated real PostgreSQL backup/restore and post-snapshot deletion reconciliation drill, also included in CI.
- Smaller approved wordmark asset and route-based loading of information pages.
- Explicit operator-only moderator provisioning; see [moderation](moderation.md).

## Still required before a public release

| Work                                        | Completion criteria                                                                                                                                        |
| ------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Age assurance review                        | Self-declared 18+ participation is implemented. Assess the appropriate assurance method before public launch; no identity/age verification is claimed.     |
| Privacy Policy, Terms, community guidelines | Publish text matching actual data collection, moderation, retention, audience and an operator contact.                                                     |
| Production deployment                       | Domain purchased; choose hosting and configure DNS, HTTPS, production Google OAuth, secure environment variables, database migration/recovery and backups. |
| Operational checks                          | Verify restore from backup, error monitoring, proxy-aware rate limits, production session/cookie behavior and a way to handle abuse reports.               |
| Real-device pilot                           | Test actual Android/iPhone browsers and slow/interrupted connections with a small Dhampur audience; record and fix failed flows.                           |

## Policy drafting status

The owner selected an **18+ pilot first; younger users later**. The owner will operate personally. Support/privacy email is **aaspaas.hello@gmail.com** (Aaspaas Support); the confirmed personal operator is **Deepak Kumar**. Final grievance procedures and retention/provider details remain pending. [Policy drafts and launch gaps](policies/README.md) are saved for review; the app exposes clearly marked policy previews rather than effective terms.

A legal-retention mapping is now an explicit launch task: the current hard-delete and 90-day moderation cleanup are implementation defaults, not a verified Indian statutory retention policy. Review relevant IT Rules, phased DPDP duties, legal holds and backups before publishing deletion/retention promises.

## Pilot improvements

Review the implemented Hindi wording with local users, provide a feedback contact and measure signup → completed profile → first request/join → first conversation. Those measurements should follow the published privacy choices.

Account deletion and retention are implemented locally. English/Hindi and local browser usability checks are implemented. The next milestone is audience/policy and deployment decisions, followed by native-device and resident testing. Hosting and final policy/retention details need concrete owner decisions before they can be marked complete. New large social features are not needed to validate the initial product.

Deployment topology, proxy configuration, recovery drill and outstanding production checks are described in [deployment and recovery](deployment-and-recovery.md).
