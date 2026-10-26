# Groups, memberships and text chat

Groups are now PostgreSQL records. Anyone can browse public group metadata; creating, joining and leaving require Google sign-in and a completed profile. Communities remain interest-first. Adult gender preferences belong to the separate personal-connections feature and do not filter group membership.

## User flow

- Explore filters real groups by town/village, district, interest and text search. Custom village names work. Search is literal, including `%` and `_`.
- New group asks for name, purpose, interest, town/village and district. The creator becomes the first member automatically.
- View group opens real group details. Join group adds the signed-in account; repeated joins never duplicate it. Leave group removes that account's membership.
- My groups shows communities the account owns or joined, across locations. Its first visit starts without search/interest filters; subsequent visits remember its own filters separately from Explore. Cached lists stay visible during background refresh.
- Example communities are available behind an explicit toggle, clearly labelled, and never seeded into the real tables. Their chat/Plans panels remain illustrative.
- Joined members can read and send real text messages in the group detail screen. Non-members see a join prompt. Shared Plans remain future work.

## Endpoints

| Method | Path                         | Access                                                    |
| ------ | ---------------------------- | --------------------------------------------------------- |
| GET    | `/api/groups`                | Public metadata; optional authenticated membership status |
| GET    | `/api/groups/mine`           | Completed profile; own memberships                        |
| GET    | `/api/groups/:id`            | Public metadata; optional own membership status           |
| POST   | `/api/groups`                | Completed profile, exact Origin and session CSRF token    |
| PUT    | `/api/groups/:id/membership` | Join as the authenticated account; same write checks      |
| DELETE | `/api/groups/:id/membership` | Leave as the authenticated account; same write checks     |
| GET    | `/api/groups/:id/messages`   | Completed profile and current group membership            |
| POST   | `/api/groups/:id/messages`   | Current member, exact Origin and session CSRF token       |

Lists accept optional `locality`, `district`, `interest`, `q` and opaque `cursor` parameters. Each response returns at most 20 groups and a `nextCursor`. Ordering uses creation time plus UUID; timestamp precision is milliseconds so cursors round-trip exactly. Reads use no-store because membership status is specific to the viewer. Unknown IDs return 404 and malformed UUIDs/cursors return 400.

Metadata responses contain ID, name, purpose, interest, locality, district, actual member count, creation date and the viewer's own membership (`owner`, `member`, null). They do not expose owner/account IDs, email, DOB, gender, preferences, creation request IDs or member rosters.

## Database and concurrency

Migration `0004_groups_and_memberships.sql` adds `groups` and `group_memberships`.

- Creator membership and group creation commit together in one transaction.
- Membership uses a composite primary key `(group_id, account_id)` and idempotent inserts, preventing concurrent duplicate joins.
- Creation carries a client-generated `requestId`, unique per owner. Reusing it with identical data returns the same group; changing its payload returns 409. The form retains this key across a failed request so retries do not create duplicates.
- Creation locks the owning account row before idempotency/quota checks. A persistent limit of ten new groups per account per 24 hours bounds creation spam; existing identical retries still work when the limit has been reached.
- Joining/leaving checks the group inside a transaction with an update lock. Creator ownership is derived from `groups.owner_id`; it cannot be forged through request bodies.
- Owners cannot leave their group in this milestone (409). Ownership transfer, group editing/deletion, private groups, join approvals and member management are future work. Moderator closure and reporting are available; see [moderation](moderation.md).
- Member counts are calculated from membership rows, not caller-provided counters.
- SQL errors become generic service errors rather than exposing queries or credentials.

No group member roster or Socket.IO subscription has been added. Direct connections and private chat are implemented separately; see [people-and-chat.md](people-and-chat.md). This local milestone does not establish public-launch readiness.

## Text chat

Migration `0008_group_messages.sql` adds the message table, unique per-group sequence and per-sender client-message keys, a sender/time quota index, and a group sequence counter. Run `npm run db:migrate` before the updated API. It uses the existing PostgreSQL/API services.

Members see the latest fifty messages in chronological order and can load earlier pages with `before`. Polling uses `after`, including zero for an empty chat; catch-up pages also contain at most fifty messages and continue from the last returned sequence. Sending accepts `{ body, clientMessageId }`. Text is trimmed, limited to 1–2000 characters and rendered as plain text, including Hindi and multiline messages. Sender display name, sender ID, timestamp and a viewer-relative `mine` flag are returned; email, DOB and client retry IDs are not returned.

The UI polls every five seconds while the group workspace and page are visible, and refreshes on focus. Hidden workspaces pause polling and retain loaded history. A failed send keeps its text and client key so retrying a committed send returns the existing message. Reusing that key with different text returns 409. Members may send sixty new messages per minute across groups; identical retries do not consume quota.

Membership mutations and sends serialize on the group row. Reads take a shared group lock while checking membership and loading messages. A send or read that commits before a leave may succeed; after leave completes, new reads, sends and retries are denied. An already-open chat clears on its next access check. This does not erase text previously seen by a member.

These are shared community conversations: new and rejoining members can read earlier group history. Leaving does not delete messages. Account deletion cascades that sender's messages at the database level; account deletion is available in Settings; it also deletes groups created by that account and all their messages. See [account deletion](account-deletion.md). There is no new age gate for groups. The separate 18+ personal-discovery and private-connection rules are unchanged. Personal connection blocks do not hide messages between members of the same shared group.

Group chat is access-controlled, not end-to-end encrypted. Attachments, read receipts, push notifications, message editing/deletion, member management remain follow-up work. Reporting and moderator actions are available; see [moderation](moderation.md).

## Verification

```sh
npm run check
npm run groups:smoke
```

`groups:smoke` uses the real HTTP API and PostgreSQL with isolated accounts/groups that it removes afterwards. It covers authentication, onboarding, Origin/CSRF checks, creator membership, concurrent create/join, idempotency, privacy, owner leave protection, My groups, literal filters, pagination and quotas. Chat checks cover non-member/incomplete/anonymous access, CSRF/Origin, invalid text/cursors, Unicode, concurrent retries, conflicting retry payloads, sender privacy, chronological pagination/catch-up, per-minute quotas, separate groups and leave/send races. It does not call Google.

Browser QA separately exercises two isolated database-backed sessions: create, refresh persistence, My groups, join, leave, member counts, anonymous sign-in prompts and 320–1140px layouts. Screenshots `aaspaas-create-group-example.png` and `aaspaas-live-group-example.png` show those temporary QA fixtures, not actual local communities. Those fixtures are removed after the run.

Group-chat browser verification uses two isolated sessions without discovery opt-in or birthday requirements. It checks join gating, empty-chat polling, Hindi messages, keyboard sending, a committed send with a lost response and duplicate-free retry, history loading, hidden-workspace polling/retention, leave/rejoin, external membership revocation and 320–1140px light/dark layouts. Screenshots `aaspaas-group-chat-live.png`, `aaspaas-group-chat-mobile.png` and `aaspaas-group-chat-dark.png` contain temporary QA fixtures that are removed after testing.
