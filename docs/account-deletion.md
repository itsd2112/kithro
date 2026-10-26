# Account deletion and data retention

Settings → Delete my account opens a review screen. It shows counts of created groups, other affected members, joined groups, authored group messages and connections/requests. Nothing is deleted by opening the screen, cancelling or pressing Escape. The user must type `DELETE` and select **Permanently delete account**.

## First-release behavior

Deletion applies only to the authenticated account and commits as one PostgreSQL transaction:

| Data                          | Behavior                                                                                                                                                                |
| ----------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Account and profile           | Delete Google subject/email mapping, profile, birthday, gender, interests and preferences.                                                                              |
| Sessions                      | Delete every session for that account, including other devices; clear this browser's session/login cookies.                                                             |
| Connections and private chat  | Delete relationships involving the account and their private-message history for both participants.                                                                     |
| Groups created by the account | Delete those groups, every membership and all messages in them, including other members' messages. The confirmation explains this explicitly and shows affected counts. |
| Other joined groups           | Keep the groups and other members' messages. Remove the deleting account's membership and authored messages.                                                            |
| Moderator role                | Delete the account's role; another moderator or an operator must manage any remaining work.                                                                             |
| Reports and review history    | Keep existing case evidence/notes within the report's 90-day retention window. Foreign-key references to the deleted account, groups and connections are set to null.   |

There is no automatic ownership transfer and no archive pretending to remain an active community. A future group-transfer flow can be added separately. Membership/message counts in the preview are informational snapshots; activity by other members may change before confirmation.

Deleting Aaspaas does not delete the user's Google account. Signing in with Google later creates a new Aaspaas account with a new ID and incomplete profile. It does not restore groups, conversations, memberships or moderator access. Already-seen text cannot be removed from another person's memory, screenshots or previously received responses.

Moderation evidence is an explicit exception to active-account cleanup. It may contain the reported name/content and reporter/review notes; unlinking account references does not make free-text evidence anonymous. Evidence is available to authorized moderators, not other users. Its review window runs from the report creation date, independently of account deletion or later reviews.

## HTTP and confirmation

| Method | Route                        | Behavior                                                                                      |
| ------ | ---------------------------- | --------------------------------------------------------------------------------------------- |
| GET    | `/api/auth/account/deletion` | Own signed-in preview; incomplete profiles are allowed. No-store response.                    |
| DELETE | `/api/auth/account`          | Exact Origin, own session and CSRF; body `{ confirmation: "DELETE", token }`; success is 204. |

The preview token is bound to the account, current session CSRF secret, five-minute expiry and a fingerprint of the account's created group IDs. The server verifies its HMAC, identity and expiry, then recalculates the group fingerprint under an account lock. A newly created/deleted owned group requires a fresh review (409). Invalid/expired confirmation returns 400. Caller-supplied account IDs are ignored; there is no delete-another-user endpoint.

The transaction locks the account, its moderator role and related report resources, then existing private relationships and group resources in UUID order before profile cascades. Group membership writes now use the same actor-account-before-group order. Moderator review takes the target account lock before its report/resource locks, excluding the acting moderator's own account. These orders serialize cleanup with existing writes and reduce conflicting lock cycles. On a database failure the transaction rolls back group deletion, revision changes and account deletion together.

Surviving groups increment their chat revision before authored-message removal. Open group chats reload visible history on the next poll, including older loaded messages; private chats whose connection disappeared lose access. The deleting browser clears all cached workspaces, people, pending confirmations, filters and session state after confirmed success. Requests authorized before a concurrent deletion may finish first; later requests with removed sessions fail.

If the deletion response is lost, is an unexpected successful proxy response, or the server cannot confirm the result, the client does not claim success or silently repeat the destructive action. It explains the uncertainty and offers Reload app to check the server session. An expired session is also not presented as proof that deletion completed.

## Report retention

`RetentionService` removes reports older than ninety days with their cascading review history. Expired cases are immediately excluded from the moderator queue and cannot be reviewed, even before physical cleanup runs. Cleanup acquires up to 500 expired cases with `FOR UPDATE SKIP LOCKED`, allowing bounded work without waiting for an active review lock. Group/message moderation flags are not undone when their case expires.

In production, cleanup runs after API startup and every six hours, one bounded batch per run. A backlog or unavailable database can delay physical removal; error monitoring and the operator command should be used during deployment/operations. Development does not automatically purge records. Operators can drain all currently available expired batches with:

```sh
npm run build
npm run retention:purge
```

This command removes expired real cases; it is not a dry run. The integration suite instead scopes cleanup to isolated fixture IDs. No extra database table, external worker or paid service is required. Migration `0010_account_deletion_retention_indexes.sql` adds indexes for report/account/group/connection cleanup and retention selection.

Production backup expiry and deleted-account handling during restore must be configured with the deployment. This local flow operates on the active database; no production backup service is currently configured. Backup recovery must not silently republish deleted account data.

## Verification

```sh
npm run check
npm run deletion:smoke
```

The HTTP/PostgreSQL suite uses temporary accounts and cleans them afterwards. It covers authentication, Origin/CSRF, typed confirmation, token tampering/expiry/identity, changed-group review, full rollback after an injected failure, multi-session revocation, metadata/message/member cleanup, preservation of other joined communities, retained case references, fresh signup, unfinished profiles, concurrent deletions across shared groups and bounded report/audit retention. It does not delete real local user accounts.

Browser verification covers cancel/Escape and focus return, typed confirmation, changed-group review, counts, 320–1140px light/dark layouts, private-cache cleanup, live shared-message/group revocation, unfinished profiles and lost-response uncertainty. Screenshots `aaspaas-account-deletion-desktop.png`, `aaspaas-account-deletion-mobile.png` and `aaspaas-account-deletion-dark.png` contain temporary fixtures removed after testing.
