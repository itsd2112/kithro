# Real groups and memberships

Groups are now PostgreSQL records. Anyone can browse public group metadata; creating, joining and leaving require Google sign-in and a completed profile. Communities remain interest-first. Adult gender preferences belong to the separate personal-connections feature and do not filter group membership.

## User flow

- Explore filters real groups by town/village, district, interest and text search. Custom village names work. Search is literal, including `%` and `_`.
- New group asks for name, purpose, interest, town/village and district. The creator becomes the first member automatically.
- View group opens real group details. Join group adds the signed-in account; repeated joins never duplicate it. Leave group removes that account's membership.
- My groups shows communities the account owns or joined, across locations. Its first visit starts without search/interest filters; subsequent visits remember its own filters separately from Explore. Cached lists stay visible during background refresh.
- Example communities are available behind an explicit toggle, clearly labelled, and never seeded into the real tables. Their chat/Plans panels remain illustrative.
- Real group messaging and Plans are not implemented. The real detail screen says so; it does not display fake conversations or enable a fake composer.

## Endpoints

| Method | Path                         | Access                                                    |
| ------ | ---------------------------- | --------------------------------------------------------- |
| GET    | `/api/groups`                | Public metadata; optional authenticated membership status |
| GET    | `/api/groups/mine`           | Completed profile; own memberships                        |
| GET    | `/api/groups/:id`            | Public metadata; optional own membership status           |
| POST   | `/api/groups`                | Completed profile, exact Origin and session CSRF token    |
| PUT    | `/api/groups/:id/membership` | Join as the authenticated account; same write checks      |
| DELETE | `/api/groups/:id/membership` | Leave as the authenticated account; same write checks     |

Lists accept optional `locality`, `district`, `interest`, `q` and opaque `cursor` parameters. Each response returns at most 20 groups and a `nextCursor`. Ordering uses creation time plus UUID; timestamp precision is milliseconds so cursors round-trip exactly. Reads use no-store because membership status is specific to the viewer. Unknown IDs return 404 and malformed UUIDs/cursors return 400.

Metadata responses contain ID, name, purpose, interest, locality, district, actual member count, creation date and the viewer's own membership (`owner`, `member`, null). They do not expose owner/account IDs, email, DOB, gender, preferences, creation request IDs or member rosters.

## Database and concurrency

Migration `0004_groups_and_memberships.sql` adds `groups` and `group_memberships`.

- Creator membership and group creation commit together in one transaction.
- Membership uses a composite primary key `(group_id, account_id)` and idempotent inserts, preventing concurrent duplicate joins.
- Creation carries a client-generated `requestId`, unique per owner. Reusing it with identical data returns the same group; changing its payload returns 409. The form retains this key across a failed request so retries do not create duplicates.
- Creation locks the owning account row before idempotency/quota checks. A persistent limit of ten new groups per account per 24 hours bounds creation spam; existing identical retries still work when the limit has been reached.
- Joining/leaving checks the group inside a transaction with a key-share lock. Creator ownership is derived from `groups.owner_id`; it cannot be forged through request bodies.
- Owners cannot leave their group in this milestone (409). Ownership transfer, group editing/deletion, closed groups, join approvals and moderation are future work.
- Member counts are calculated from membership rows, not caller-provided counters.
- SQL errors become generic service errors rather than exposing queries or credentials.

No group member list, group messaging endpoint or Socket.IO subscription has been added. Direct connections and private chat are implemented separately; see [people-and-chat.md](people-and-chat.md). This local milestone does not establish public-launch readiness.

## Verification

```sh
npm run check
npm run groups:smoke
```

`groups:smoke` uses the real HTTP API and PostgreSQL with isolated accounts/groups that it removes afterwards. It covers authentication, onboarding, Origin/CSRF checks, creator membership, concurrent create/join, idempotency, privacy, owner leave protection, My groups, literal filters, pagination and quotas. It does not call Google.

Browser QA separately exercises two isolated database-backed sessions: create, refresh persistence, My groups, join, leave, member counts, anonymous sign-in prompts and 320–1140px layouts. Screenshots `aaspaas-create-group-example.png` and `aaspaas-live-group-example.png` show those temporary QA fixtures, not actual local communities. Those fixtures are removed after the run.
