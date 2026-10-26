# Reporting and moderation

Signed-in users with a completed profile can report a person, group, direct message or group message. Reporting does not automatically block, hide or penalize someone. Only explicitly granted moderators can see the review queue and take action.

## User flow

- People cards and connection-row options have **Report person**.
- Group details have **Report group** for people other than the creator.
- Other members' and participants' messages have a small **Report** action.
- The same dialog asks for a reason and optional details (up to 1000 characters), then confirms receipt. Reasons cover spam/scam, harassment, inappropriate content, fake profiles, safety concerns and other issues.
- The reporter is told that a moderator can see the reported content and reason. Reporter identity and notes are not sent to the reported person. This is confidential reporting, not anonymous reporting to the service.

A report includes an immutable snapshot of the specific reported profile purpose, group description or message. Moderators do not receive whole private conversations through this feature. Raw text is rendered as text, including in evidence and review notes.

## Moderator access

Apply migration `0009_reports_and_moderation.sql` with `npm run db:migrate`.

There is no public role-assignment endpoint, signup role, email allowlist or automatic first-user administrator. An operator with the admin database connection grants an existing, active account with a completed profile:

```sh
npm run admin:grant -- <account-uuid>
```

The account UUID is `user.id` in the owner's authenticated `/api/auth/session` response. Use the intended account's ID, not an email address. Then reopen **Account menu → Settings → Moderation reports**. To revoke:

```sh
npm run admin:grant -- <account-uuid> --revoke
```

The CLI uses `DATABASE_ADMIN_URL`, which must stay on the server/operator machine. The browser never receives it. Role checks happen on every moderation request. Hiding a UI control is not the authorization boundary. No real user's role is granted by migrations or test fixtures.

## Review actions

The queue has Needs review, Action taken and Dismissed sections, plus 25-item cursor pagination. Every action requires an explicit review note and confirmation. Review history records the action, note, timestamp and server-side moderator account ID. The UI displays notes and timestamps, without exposing reporters' private profile fields.

- **Dismiss report:** close it without changing the target.
- **Hide message:** replace the message body with a moderation notice in participant APIs and direct-chat previews. The original is retained for review and restoration.
- **Close group:** remove it from Explore/My groups and public detail and stop joins and group chat. Existing memberships/history remain stored.
- **Suspend account:** revoke sessions and prevent new Google session establishment, authenticated feature access, people discovery and eligible private conversations.

Each resolved report offers only the reversal corresponding to its action: restore message, reopen group or restore account. A reversed report cannot be acted on repeatedly. Restoring an account requires a fresh login; revoked sessions remain invalid. Moderators cannot suspend themselves or another moderator through this screen. Role disputes require an operator to handle access deliberately through the CLI.

An already-open chat checks revisions while polling and reloads its visible history after a message action, so an older cached body is removed too. Closing a group or suspending a private-chat participant clears access on the next check. Content already seen cannot be recalled, and an operation authorized before a concurrent action may complete first. Personal blocks and existing age/opt-in rules remain separate from moderation.

## API and storage

| Method | Route                                | Permission                                        |
| ------ | ------------------------------------ | ------------------------------------------------- |
| POST   | `/api/reports`                       | Completed profile, session, exact Origin and CSRF |
| GET    | `/api/moderation/access`             | Own capability only                               |
| GET    | `/api/moderation/reports`            | Moderator; status and opaque cursor               |
| POST   | `/api/moderation/reports/:id/review` | Moderator, exact Origin and CSRF                  |

Reports use client request IDs for duplicate-free retries. Reusing an ID with different text/target returns 409. An already-open report by the same reporter for the same target returns the existing receipt. A serialized persistent limit allows twenty new reports per account per 24 hours, while retries remain usable. The creation response contains only the report ID, not stored evidence or administrative fields.

People reports require an accessible shared-interest profile or existing relationship and adult profiles. Direct-message reports require the reporter to be an adult participant in that conversation generation. Group-message reports require current membership; group reports use public metadata. Callers cannot report their own content, choose the reporter identity or set moderation status. Unknown/inaccessible targets do not expose message text.

Tables `reports`, `moderator_accounts` and `moderation_events` store the queue and audit trail. Account suspension, group closure, hidden-message markers and chat revisions live on their corresponding records. Message actions serialize with sends/reads using the existing parent conversation/group locks. Ordinary profile, metadata, message and connection DTOs do not expose moderation evidence or reporter identity.

Evidence and audit entries follow a 90-day case window, after which scheduled/operator cleanup removes them. Account deletion removes active personal data and unlinks case references; see [account deletion and retention](account-deletion.md). This milestone does not implement appeals, moderator assignment in the browser, automated classifiers, emergency escalation or notification delivery.

## Verification

```sh
npm run check
npm run moderation:smoke
```

The integration suite uses real HTTP/PostgreSQL with isolated fixtures removed afterwards. It verifies authentication, onboarding, Origin/CSRF, target access, self-report rejection, private evidence boundaries, input limits, concurrent deduplication, retries, quotas, role checks, queue pagination/cursor binding, review history, message hide/restore and preview masking, group close/reopen, suspension/session revocation and restoration. Existing auth, people and groups suites cover regressions. CI runs the moderation smoke as well.

Browser verification uses isolated reporter, target and moderator accounts. It covers the operator CLI grant/revoke, role-gated Settings, person/group/message report dialogs, a lost-response retry, live message hiding/restoration in both chat types, group closure, private-chat suspension revocation and 320–1140px layouts. QA screenshots `aaspaas-report-dialog.png`, `aaspaas-moderation-desktop.png` and `aaspaas-moderation-dark.png` contain temporary fixtures removed after the run.
