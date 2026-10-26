# First release checklist

The current local implementation supports Google login, profile onboarding, optional specific interests, adult opt-in people discovery, connection requests, private text chat, groups and member-only group text chat.

## Added for release preparation

- Reporting for people, groups and individual messages.
- A role-gated moderation queue with review notes, audit history and reversible actions.
- Message hiding, group closure and account suspension enforced by the API.
- Duplicate-free report retries, persistent report quotas and moderation integration checks in CI.
- Explicit operator-only moderator provisioning; see [moderation](moderation.md).

## Still required before a public release

| Work                                        | Completion criteria                                                                                                                                                                  |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Account deletion and retention              | Users can request/delete accounts; group ownership, shared messages, reports and audit retention have documented behavior and verified cleanup.                                      |
| Younger-user policy                         | Define the intended signup/groups audience, privacy defaults and moderation/support process; implement resulting product requirements. Personal discovery/chat remains adult opt-in. |
| Privacy Policy, Terms, community guidelines | Publish text matching actual data collection, moderation, retention, audience and an operator contact.                                                                               |
| Production deployment                       | Choose hosting/domain; configure HTTPS, production Google OAuth, secure environment variables, database migration/recovery and backups.                                              |
| Operational checks                          | Verify restore from backup, error monitoring, proxy-aware rate limits, production session/cookie behavior and a way to handle abuse reports.                                         |
| Real-device pilot                           | Test actual Android/iPhone browsers and slow/interrupted connections with a small Dhampur audience; record and fix failed flows.                                                     |

## Pilot improvements

Evaluate Hindi/Hinglish labels with local users, provide a feedback contact and measure signup → completed profile → first request/join → first conversation. Those measurements should follow the published privacy choices.

The next implementation milestone is account deletion and retention behavior. Deployment, legal/operator details and the pilot audience need concrete owner decisions before they can be marked complete. New large social features are not needed to validate the initial product.
