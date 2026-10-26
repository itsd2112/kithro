# People-first Aaspaas

Aaspaas starts with a nearby person and a shared purpose: an SSC study partner, gym buddy, cricket teammate or someone to learn with. Groups support that journey. The primary navigation is People nearby → Connections → Groups; this is not an event-booking flow.

## Visibility and eligibility

- Google signup and groups have no new age gate. Personal discovery and private chat require a completed profile and a server-calculated age of at least 18.
- Every profile starts with discovery **off**, including existing users. Enabling it requires a self-declared adult birthday and a purpose of 10–160 characters.
- The profile form explains exactly what discovery reveals: name, age, optional gender, town/village, district, interests and purpose. DOB, email, Google subject and connection preferences stay private. “Prefer not to say” is represented as no public gender.
- Discovery requires the viewer to opt in too. Results share at least one interest and respect **both** users' optional gender preferences. The default area is the viewer's town/village and district; “All areas” expands it. Free-text villages remain supported. There is no GPS proximity or distance claim.
- Turning discovery off removes the person from discovery and prevents new requests/acceptance. Existing accepted adult connections remain usable. Changing/removing DOB so age is unknown/under 18 immediately denies private message reads and writes, and clears discovery/preference.
- This is an eligibility rule based on supplied DOB, not identity or age verification.

Specific interests such as SSC preparation, gym and coding are optional. Discovery ranks more shared specific choices first, with broad-category matches still available. See [specific interests](specific-interests.md) for the catalog, filtering and migration.

## Requests and chat

1. Send a connection request from a real person's card. A matching interest and mutual preference are rechecked on the server.
2. Only the recipient can accept or decline. Simultaneous opposite requests never auto-accept. The sender can cancel an outgoing request.
3. Acceptance opens a one-to-one text conversation. Both participants must remain adult and eligible for private chat.
4. Either participant can remove the connection or block the other from the card's options. Blocking hides discovery and connections and denies subsequent chat reads/sends on both sides. A chat already open clears when its next poll detects revocation.
5. Unblocking does not restore acceptance. A new request is allowed after a seven-day cooldown. Reacceptance starts a new conversation generation; old-generation history is not returned.

Messages persist in PostgreSQL and render as plain text. The client polls every five seconds while visible, refreshes on focus, loads the latest 50 messages and supports earlier history. The connection screen refreshes every 15 seconds while visible. There are no delivery/read receipts, media uploads, push notifications or Socket.IO transport yet. “Private” means access controlled to the two participants; this is not end-to-end encryption.

## HTTP API

Every route requires a session and completed profile. Writes also require exact `Origin` and session-bound CSRF. Responses use `Cache-Control: no-store`.

| Method       | Path                            | Purpose                                                                                                                            |
| ------------ | ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| GET          | `/api/people`                   | Adult opt-in discovery; `locality`, `district`, `interest`, specific `topic`, literal `q`, opaque ranked `cursor`; 20 results/page |
| POST         | `/api/people/:id/request`       | Request an eligible person; identical pending/accepted retries are idempotent                                                      |
| GET          | `/api/connections`              | 25 relationships/page; section (chats, connected, incoming, outgoing), `q`, `interest`, opaque `cursor`                            |
| PUT          | `/api/connections/:id/accept`   | Recipient acceptance; accepted retry is idempotent                                                                                 |
| POST         | `/api/connections/:id/decline`  | Recipient declines                                                                                                                 |
| DELETE       | `/api/connections/:id/request`  | Sender cancels                                                                                                                     |
| DELETE       | `/api/connections/:id`          | Remove accepted connection                                                                                                         |
| PUT / DELETE | `/api/people/:id/block`         | Block/unblock; each participant's flag is independent                                                                              |
| GET          | `/api/connections/blocked`      | Own blocked names/IDs, bounded to 200                                                                                              |
| GET          | `/api/connections/:id/messages` | Accepted participants only; latest 50, `before` or `after` sequence and optional expected `generation`                             |
| POST         | `/api/connections/:id/messages` | `{ body, clientMessageId, generation }`; 1–2000 characters                                                                         |

Malformed input returns 400, unauthenticated access 401, ineligible/state-restricted operations 403, unavailable/unowned/blocked connections 404, conflicting state/generation 409, quotas 429 and sanitized database failures 503. Blocked state is not exposed to the other person. Connection lists use cursor pagination with no 200-contact cutoff. The separate blocked-name endpoint remains bounded to 200.

## Managing a larger network

Connections opens on **Chats**. It shows accepted conversations with messages in their current generation, newest activity first, with a short plain-text latest-message preview, sender indicator and timestamp. These are conversation totals, not unread counts or read receipts.

**My connections** includes all eligible accepted contacts, including people you have not messaged yet. **Requests** has Received and Sent views; its main badge counts incoming requests. Accept & chat accepts the request and opens the private conversation. Decline, cancel, remove and block retain their existing server permissions. Remove/block are under each row’s options, with confirmation.

Lists use compact rows and fetch 25 items at a time. Load more appends the next page; there is no overall 200-connection cap. Name, town/village, district, purpose and interest search runs in PostgreSQL across the entire selected section, including pages not loaded yet. Interest filters are server-side too. Counts cover each whole section, independent of the current search. Each section remembers its search, interest filter and loaded pages. Clearing/changing filters starts the corresponding query; explicit refresh or a relevant mutation resets its cursor.

Pagination sorts by activity timestamp plus connection UUID. Opaque cursors bind the section, normalized search and interest; mismatches return 400. New activity can move a row before the current cursor; Refresh returns the latest order, and the client deduplicates appended pages. This is live keyset pagination rather than a frozen snapshot.

The first page refreshes every 15 seconds while visible, pausing while typing, using menus, sending actions or loading more. Later loaded pages remain stable across tab switches until manual refresh or a relevant mutation. Cached first pages revalidate without disappearing, and hidden workspaces pause polling. Latest previews are returned only for accepted relationships and their active conversation generation, so pending re-requests and reaccepted connections cannot reveal old-history snippets.

Migration `0006_connection_activity_indexes.sql` adds account/activity/UUID indexes for both sides of a connection. No new paid service or infrastructure is needed.

## Persistence and concurrency

Migration `0005_people_connections.sql` adds profile visibility/purpose, `connections` and `direct_messages`. A canonical UUID pair has one unique relationship row. Independent per-person block flags prevent one person from overriding the other's block.

- Request/accept/remove/block/send operations lock the relationship row. A block or removal cannot race with a later authorized send; a concurrent send may commit before the block, but future access is denied.
- Both profile rows are read with shared locks during eligibility checks, serializing against DOB/visibility edits.
- New requests lock account rows in sorted order before quota checks. Limits are 30 distinct sent relationships per 24 hours and 100 pending incoming requests per recipient. Decline/cancel/remove have a seven-day re-request cooldown.
- Sending locks the sender account and relationship. Limits are 60 messages per sender per minute. A server-assigned monotonically increasing sequence orders a conversation; client clocks are irrelevant.
- Client message IDs are unique per sender, connection and generation. Identical retries return the saved message; reusing a key with different text returns 409. The frontend retains a failed message's key for retry.
- Reacceptance increments the generation and resets its sequence. Reads always select the active generation, so unblocking/reconnecting cannot expose old history through cursor manipulation. Earlier rows remain in storage until account deletion removes the relationship; see [account deletion](account-deletion.md).

No Redis, paid realtime service or extra hosting component is added. Reporting and moderator actions are implemented; see [moderation](moderation.md). Account deletion and report retention are implemented; see [account deletion](account-deletion.md). Blocked-list pagination and production operational review remain follow-up work before a wider launch.

## Verification

```sh
npm run check
npm run smoke
npm run auth:smoke
npm run groups:smoke
npm run people:smoke
```

The people smoke uses actual HTTP and PostgreSQL with isolated fixtures removed in `finally`. It covers opt-in/age/preferences/shared interests, privacy, Origin/CSRF, request concurrency and recipient permissions, accepted-only messages, idempotent sends, ordering/pagination, DOB-change revocation, block/send races, independent blocks, reconnect generations and persistent request quotas. It also verifies 205 contacts across nine pages with tied timestamps, full-list/literal search and interest filters, counts, chat ordering/previews, cursor isolation, eligibility and old-generation preview protection. It does not call Google.

Browser verification uses two isolated database sessions for explicit opt-in → discovery → request → acceptance → two-way chat → block revocation, plus persistence, Groups navigation and 320–1140px layouts. Screenshots `aaspaas-people-example.png`, `aaspaas-connections-example.png` and `aaspaas-private-chat-example.png` show temporary QA accounts, removed after testing.

The paginated UI was browser-tested with 205 temporary contacts: full-list search before loading later pages, all pages reachable, requests/directions, accept-and-chat, cancel/decline, keyboard tabs, block/unblock and 320–1140px light/dark layouts. Screenshots `aaspaas-connections-desktop.png`, `aaspaas-connections-mobile.png` and `aaspaas-connections-dark.png` contain those temporary QA contacts; fixtures are removed after testing.
