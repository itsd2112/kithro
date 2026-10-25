# Aaspaas System Design

Learning guide and implementation reference

Version 1.0 | 25 October 2026 | Status: proposed architecture

## 01 Architecture decision

Build Aaspaas as a React web application backed by one modular NestJS application and PostgreSQL. Use Google OpenID Connect to establish identity, an opaque server-side session for subsequent requests, HTTP endpoints for durable writes, and Socket.IO for live change notifications.

The first deployment serves Dhampur and nearby villages. Locality and interest data make the same application reusable for Bijnor, Meerut and Moradabad. A gym group, exam group and cricket group share one group model; a physical venue is optional context.

This document replaces the earlier Next.js and Supabase recommendation for implementation planning. The chosen baseline is React plus Vite, NestJS with its Express adapter, Drizzle and PostgreSQL on Neon, a small VPS and Cloudflare Pages. No service, domain or production backend has been provisioned.

**How to use this guide.** Read sections 03 to 06 for architecture and authentication, 07 to 12 for data and message correctness, and 14 to 19 for deployment and implementation. Diagrams show the proposed design, not an existing deployed system. Each figure includes a learning takeaway; the editable package contains Mermaid and SVG versions.

**The central rule.** The database owns durable state. The browser proposes actions; NestJS validates identity and permissions; PostgreSQL constraints and transactions protect invariants. A socket notification is a hint to refresh authorized data, not proof that a message was stored or read.

**Keep the first release small.** One backend process, one database, one code repository. Add infrastructure when measurements justify it. No Redis, message broker, microservices, Kubernetes or separate search engine is required for this baseline.

**Terminology.** Authentication identifies the user. Authorization decides whether that user may perform an action on a specific resource. Persistence makes a change survive a process restart. Idempotency makes a retried operation produce one logical result.

## 02 Scope and sizing assumptions

The release includes locality discovery, Google sign-in, profiles, interest-based groups, membership, member-only group messages, accepted connections, private text chat, simple plans and RSVPs, report/block tools and a protected moderation queue. Browse group descriptions without signing in; require an eligible account to participate.

The product remains intended for a broad age range. Google sign-in does not establish age, guardian consent, phone ownership or residence. Age-aware participation is a required launch workstream, described in section 16; an unrestricted all-age network is not assumed ready.

| Dimension | Initial planning assumption |
| --- | --- |
| Accounts | 100 invited online beta accounts |
| Daily active accounts | 20 |
| Simultaneous connected clients | 25 |
| Messages | 500 text messages per day across all conversations |
| Message limit | 2,000 characters; validate encoded bytes too |
| Discovery and history page | 20 groups and 50 messages maximum per response |
| Uploads | Preset group covers initially; profile uploads optional |

These are test inputs, not capacity promises or acquisition forecasts. User count alone does not determine server size; concurrent sockets, database activity, payloads and queries matter.

**Proposed service targets.** With warm database compute, target p95 API reads below 600 ms, message persistence below 800 ms and live refresh within 2 seconds under the beta load. Measure end-to-end latency separately on local mobile networks. Cold database startup and provider outages require visible loading/retry states; they are not covered by a contractual SLA.

Defer calls, video, voice notes, reels, live location, payments, chat attachments and algorithmic feeds. Keep the installable PWA optional: the social link must work in a browser before installation.

## 03 System context and trust boundaries

**Figure 1 System context and trust boundaries**

```mermaid
flowchart TB
  B["User browser · React"] -->|Public assets| C["Cloudflare Pages"]
  B -->|HTTPS API and Socket.IO| A["NestJS API · permission boundary"]
  B -->|Login redirect| G["Google OIDC"]
  A -->|Code exchange| G
  A -->|TLS SQL| D[("Neon PostgreSQL")]
```

[Editable SVG](diagrams/01-context.svg)

**Read the diagram.** The browser downloads static React assets from Cloudflare Pages and communicates with NestJS over HTTPS. Only the backend connects to PostgreSQL. Google participates in login; it is not queried for every Aaspaas API call.

Use custom hosts under one owned domain: `app.example.com`, `api.example.com` and optionally `go.example.com`. These are placeholders, not purchased Aaspaas domains. Keeping app and API under the same HTTPS site simplifies cookie behavior, while CORS still applies because their origins differ.

**Trust boundary.** Treat browser fields, URL IDs and socket room names as untrusted input. Neither a hidden UI control nor an authenticated socket proves membership. The backend derives the actor from the session and checks resource eligibility on every protected operation.

The database is not exposed to the browser. Use a restricted runtime database role and a separate migration role. API authorization is mandatory in this architecture; this is not the earlier Supabase browser-direct RLS model. Database row security may be added deliberately later, but it is not silently assumed to exist.

**Learning takeaway.** Draw boundaries around credentials and authority, not just around hosting vendors. The user's device can request a resource; it cannot grant itself a role.

## 04 Backend modules and ownership

**Figure 2 One application with explicit module ownership**

```mermaid
flowchart TB
  HTTP["HTTP controllers and guards"] --> D
  WS["Socket.IO gateway"] --> D
  subgraph D["Domain services in one NestJS process"]
    A["Auth and Accounts"]
    G["Discovery and Groups"]
    C["Connections"]
    M["Messaging"]
    P["Plans"]
    R["Moderation"]
  end
  D --> DB["Repositories · Drizzle transactions · PostgreSQL"]
```

[Editable SVG](diagrams/02-modules.svg)

NestJS modules separate responsibilities inside one running application. Controllers handle HTTP contracts; services own use cases; repositories encapsulate Drizzle queries and transactions. The gateway manages authenticated socket connections and invalidations. [R1, R2]

| Module | Owns |
| --- | --- |
| Auth and Accounts | Google identity mapping, sessions, account status and eligibility |
| Discovery and Groups | Localities, interests, group metadata, membership and roles |
| Connections | Canonical user pairs, request state, blocking and private-contact eligibility |
| Messaging | Conversations, sequence allocation, message history, idempotent send and read cursors |
| Plans | Group plans, time/place, cancellation and unique RSVPs |
| Moderation | Reports, staff actions and audit records |

Services call each other through explicit interfaces; they do not reach into unrelated controllers. Shared permission helpers are domain-specific, such as `canReadConversation`, rather than a giant generic utility module.

**Learning takeaway.** A module is an ownership boundary, not a server. One deployment can stay maintainable without distributing transactions across services.

## 05 Google login and session creation

**Figure 3 Google identity becomes a Aaspaas session**

```mermaid
sequenceDiagram
  participant B as Browser
  participant A as NestJS
  participant G as Google
  participant D as PostgreSQL
  B->>A: Start login
  A->>D: Store one-use state and login transaction
  A-->>B: Redirect with state and nonce
  B->>G: Sign in and consent
  G-->>A: Callback through browser
  A->>G: Exchange code and validate ID token
  A->>D: Map issuer and subject, save session hash
  A-->>B: Set HttpOnly session cookie and redirect
```

[Editable SVG](diagrams/03-auth.svg)

Use a maintained OIDC client for authorization-code login with state, nonce and PKCE where supported. Request only `openid`, `email` and `profile`. Register the exact backend callback URI. Validate token signature, issuer, audience, expiry and nonce; identify an account by the provider issuer and `sub`, not its editable email. [R3, R4]

Before redirecting, store a short-lived, one-use login transaction bound to a pre-authentication cookie. On callback, validate and consume it before creating a new session. Reject stale, reused or mismatched callbacks. Accept only allowlisted relative return paths.

Create the Aaspaas session only after account-status checks. New users may receive a restricted onboarding session; participation remains disabled until required profile, notice and age/guardian eligibility steps pass. Do not store Google refresh tokens when the app does not need continued Google API access.

**Failure path.** Cancelled consent returns a clear retry screen. A Google login already linked to one account cannot be silently merged with another account merely because emails match. Instagram/Facebook embedded browsers may require opening the app in the system browser; restart login there rather than passing session credentials in URLs.

**Learning takeaway.** Google supplies identity evidence. Aaspaas issues and revokes its own sessions and participation permissions.

## 06 Session cookies and browser security

The browser holds a random opaque session token; PostgreSQL stores its hash, account ID, creation time, expiry and revocation state. Use at least 256 random bits. This is a proposed custom opaque-token design; if using an existing session library, follow its store and token semantics instead of mixing formats.

| Setting | Proposed configuration |
| --- | --- |
| Cookie | `__Host-aaspaas_session` on the API host |
| Attributes | `Secure; HttpOnly; SameSite=Lax; Path=/` with no Domain attribute |
| Expiry policy | 7-day idle and 30-day absolute expiry; confirm through product testing |
| Browser fetch | Explicit `credentials: include` for the API |
| CORS | Exact app origin and credentials; no wildcard origin |
| Unsafe HTTP actions | Origin validation plus a session-bound CSRF token |
| Session store | Persistent PostgreSQL store; never production MemoryStore |

The CSRF token can be fetched from an authenticated endpoint and sent in `X-CSRF-Token`; keep it out of URLs and logs. SameSite is helpful but is not the entire CSRF defense, especially with sibling subdomains. HTTP GET must not perform state-changing actions. [R5, R6, R7]

Socket.IO sends the cookie during its handshake. Validate session and Origin server-side using the handshake admission hook; HTTP CORS alone does not protect WebSocket upgrades. Recheck session validity on protected commands and bounded renewals. Disconnect at expiry, logout, suspension or revocation. Do not write session activity on every heartbeat. [R8]

Rotate the token after login or privilege changes. Check account suspension independently of a still-valid session. Throttle idle-expiry writes, for example to once per five minutes of actual use. No authentication credentials belong in localStorage. Never log raw cookies, codes or ID tokens.

**Learning takeaway.** HttpOnly limits JavaScript access to the cookie; it does not prevent CSRF, XSS-driven actions or broken resource authorization.

## 07 Identity and locality data model

**Figure 4 Identity sessions and locality relationships**

```mermaid
erDiagram
  ACCOUNTS ||--o{ AUTH_IDENTITIES : has
  ACCOUNTS ||--o{ SESSIONS : owns
  ACCOUNTS ||--o| PROFILES : has
  LOCALITIES ||--o{ PROFILES : selected_by
  LOCALITIES o|--o{ LOCALITIES : parent_of
  ACCOUNTS { uuid id PK }
  AUTH_IDENTITIES { uuid account_id FK }
  SESSIONS { uuid account_id FK }
  PROFILES { uuid account_id PK,FK }
  LOCALITIES { uuid id PK }
```

[Editable SVG](diagrams/04-identity-er.svg)

Separate authentication data from public profile data. `accounts` holds status; `auth_identities` maps provider issuer/subject to an account; `sessions` holds revocable sessions. An eligible user's broad locality appears in `profiles`; restricted eligibility and guardian references do not.

| Entity | Important keys and rules |
| --- | --- |
| accounts | UUID primary key; active/suspended/deletion state; participation state |
| auth_identities | Unique `(issuer, subject)`; account foreign key |
| sessions | Unique token hash; account foreign key; expiry/revocation indexes |
| profiles | One row per account; display name, language, locality |
| localities | Stable UUID, type, parent, Hindi/English names and aliases |
| locality_neighbors | Curated nearby relationships; unique ordered locality pair |

Support duplicate village names by showing district and parent context. Store user-selected locality IDs, not a permanent hardcoded Dhampur string. Search normalized Hindi/English names and transliteration aliases. Selected town coverage and nearby-village coverage are explicit mappings; they are not calculated from a name match.

Optional supporting tables include `interests`, `profile_interests`, `places`, `group_localities`, `account_permissions` and `guardian_consents`. A venue listing does not imply a verified business partnership. Do not require precise GPS or store a home address to discover groups.

**Learning takeaway.** Stable IDs make locality reusable; names are display and search data. Provider identity, public profile and participation eligibility answer different questions.

## 08 Community and messaging data model

**Figure 5 Reusable groups conversations and plans**

```mermaid
erDiagram
  GROUPS ||--o{ MEMBERSHIPS : has
  GROUPS ||--o| CONVERSATIONS : owns
  GROUPS ||--o{ PLANS : offers
  CONVERSATIONS ||--o{ MESSAGES : contains
  PLANS ||--o{ PLAN_RSVPS : receives
  USER_PAIRS ||--o| CONVERSATIONS : owns_direct
  USER_PAIRS ||--o{ BLOCKS : has
  GROUPS { uuid id PK }
  CONVERSATIONS { uuid group_id FK }
  MESSAGES { bigint seq }
```

[Editable SVG](diagrams/05-community-er.svg)

Use one conversation/message model for group and private text chat. A conversation has either a unique group ID or a unique user-pair ID, never both. A database CHECK constraint enforces this exclusive relationship. Group membership supplies group access; an accepted, unblocked pair supplies private access.

| Entity | Important keys and rules |
| --- | --- |
| groups | Owner, interest, purpose, moderation state and optional venue |
| memberships | Unique `(group_id, account_id)`; role and active/left/banned state |
| user_pairs | Canonically ordered account IDs; unique pair; relationship state |
| blocks | Pair and blocker; at most one block per direction |
| conversations | Type, unique group/pair FK and transactional sequence counter |
| messages | Conversation, sequence, sender, body, client message ID and moderation state |
| plans and plan_rsvps | Group, UTC start, venue text; unique RSVP per account/plan |

Message constraints: unique `(conversation_id, seq)` and unique `(conversation_id, sender_id, client_message_id)`. The second key deduplicates retries; it is not the ordering key. Message IDs can be UUIDs while `seq` is a per-conversation integer allocated under a row lock.

Supporting tables: `conversation_reads`, durable `notifications`, `reports`, `moderation_actions` and a minimal audit log. A dedicated outbox worker is a later enhancement; v1 does not claim guaranteed socket delivery.

**Learning takeaway.** Uniqueness is a database invariant, not a pre-insert SELECT. PostgreSQL constraints reject invalid writes even when two requests race. [R9]

## 09 Queries transactions and API contracts

Each request validates input and derives the actor from the session. DTO validation checks shape; services check domain rules; transactions and constraints protect changes. Do not expose direct SQL or database credentials to the client.

**History query.** Fetch up to 50 rows for one authorized conversation using `seq > after_seq ORDER BY seq ASC`. For older history use `seq < before_seq ORDER BY seq DESC`, then reverse for display. Include tombstones for deleted or removed messages so cursors advance consistently.

**Sequence allocation.** Lock/update the conversation counter and insert the message in the same transaction. That lock remains until commit, so a later message cannot commit a higher sequence ahead of an earlier uncommitted one in the same conversation. A naive global ID or timestamp cursor does not give this property. [R10]

**Conflict handling.** A retried client message ID returns the original stored result. If the same key is reused with different content, return 409 rather than silently accepting the changed text. Use a bounded retry for known database conflicts, not an unbounded retry around every exception.

| Index | Query it supports |
| --- | --- |
| messages `(conversation_id, seq)` | New/older history and cursor reconciliation |
| memberships `(account_id, state, group_id)` | My groups and permission checks |
| group_localities `(locality_id, group_id)` | Local discovery |
| user_pairs unique `(account_a, account_b)` | Connection lookup and conflict control |
| sessions unique token hash and expiry | Authentication and expired-session cleanup |
| plan_rsvps unique `(plan_id, account_id)` | One attendance record per member |

Use UTC `timestamptz` and server timestamps; display plan times in Asia/Kolkata. Use UUIDs for external resource IDs. IDs are identifiers, not authorization secrets. Return a consistent error envelope containing a code and request ID; never return raw SQL errors.

## 10 Connection lifecycle and blocking

**Figure 6 Connection states with independent directed blocks**

```mermaid
stateDiagram-v2
  [*] --> None
  None --> Pending: Request
  Pending --> None: Requester cancels
  Pending --> Accepted: Recipient accepts
  Pending --> Declined: Recipient declines
  Declined --> Pending: Retry after cooldown
  Accepted --> Removed: Remove connection
  Removed --> Pending: Fresh request
  note right of Accepted
    Directed blocks are independent.
    Either block denies private contact.
    Unblock never restores acceptance.
  end note
```

[Editable SVG](diagrams/06-connection-state.svg)

Materialize one `user_pairs` row for canonically ordered accounts using an upsert, then lock that row for relationship-changing transactions. The requester is recorded explicitly. Only the intended recipient can accept or decline a pending request; the requester can cancel. Define a re-request cooldown after decline.

An opposite-direction request does not silently accept an existing request. Return the current state and let the recipient make an explicit acceptance. Accepting updates the relationship and creates/fetches its unique direct conversation in one transaction.

**Blocks are independent.** They are directed records, not just another request state. Either direction prevents private requests, message sends and future private-history fetches under this policy. Unblocking removes only the actor's own block and does not restore a connection automatically. Require a fresh accepted request before contact resumes.

**Race rule.** Private send, block, accept and remove-connection all lock the same pair row before checking/updating state. If send commits first, the message was accepted before the block; if block commits first, send must fail. Use consistent lock ordering: pair, then conversation. Check account eligibility in the transaction as well. [R10]

After commit, evict affected sockets from private rooms and notify the clients. Permission checks still protect subsequent reads; eviction is not the sole control. Content already displayed or copied cannot be recalled by blocking.

**Learning takeaway.** A state machine describes valid transitions. A transaction and shared lock decide how concurrent transitions are ordered.

## 11 Durable message send flow

**Figure 7 Persist once then publish a change hint**

```mermaid
sequenceDiagram
  participant S as Sender
  participant A as NestJS
  participant D as PostgreSQL
  participant R as Recipient
  S->>A: POST body and clientMessageId
  A->>D: TX authorize, deduplicate, allocate seq, insert, commit
  D-->>A: Stored id and seq
  A-->>S: 201 persisted result
  A-->>R: conversation.changed with ID and seq only
  R->>A: GET history after confirmed cursor
  A->>D: Recheck read permission and fetch rows
  D-->>A: Authorized message rows
  A-->>R: Bodies and continuation cursor
```

[Editable SVG](diagrams/07-message-send.svg)

Use HTTP POST as the single write path in v1. Socket.IO carries change notifications; do not maintain a second independent socket-send implementation. Both group and private sends call the same Messaging service with different permission checks.

For a group send, serialize membership revocation and send with the same membership-row lock, then lock the conversation counter. For a private send, use the pair lock from section 10, then the conversation counter. Account-status changes must also be rechecked using a consistent transactional locking/version strategy.

Commit before returning Sent or emitting live hints. A room receives only a minimal invalidation such as `{conversationId, latestSeq}`. Recipients fetch the body through an authorized history endpoint; stale room membership cannot leak a newly blocked message's text.

**Failure window.** If the process crashes after commit but before the response or notification, the message remains stored. The sender retries with the same ID; recipients catch up on reconnect, focus or an active-thread refresh. This is deliberately best-effort live notification with durable history, not exactly-once delivery. Socket.IO defaults to at-most-once arrival. [R11]

Sent means persisted by Aaspaas. A socket acknowledgement does not mean another human read the message. Read state advances only through an explicit authorized read-cursor update.

**Learning takeaway.** A transport cannot replace persistence, idempotency or application acknowledgements.

## 12 Reconnect pagination and client state

**Figure 8 Reconciliation closes missed notification gaps**

```mermaid
flowchart LR
  A["Reconnect or focus"] --> B["Revalidate session and permissions"]
  B -->|Allowed| C["Subscribe to authorized conversation"]
  B -->|401 or 403| X["Stop and recover login or eligibility"]
  C --> D["Fetch after confirmed cursor"]
  D --> E["Merge by stable ID and sequence"]
  E --> F["Advance server continuation cursor"]
  F -->|More pages or hints| D
  F -->|Caught up| G["Continue live use"]
```

[Editable SVG](diagrams/08-reconnect.svg)

Keep a confirmed sequence cursor per open conversation in memory. On reconnect or foreground return, revalidate the session, subscribe, then fetch missing rows. Merge by stable message ID/sequence; duplicate hints or responses are harmless. If another hint arrives while catching up, repeat from the latest confirmed cursor.

Advance the cursor only after processing a contiguous server page, never just from a received `latestSeq` hint. Sequence gaps can represent tombstones; use the server response's continuation cursor. Separate the newest live cursor from the cursor used to load older history.

Socket notifications can be missed without a disconnect, including after a server crash. While a thread is visible, a low-frequency reconciliation request, for example every 60 seconds with jitter, can close that gap. Stop it in background tabs. Provide manual refresh. Do not poll every conversation or write database presence updates on socket heartbeats.

The composer tracks Draft, Sending, Sent and Failed. Generate one client message ID and preserve it through retries. A 403 means permissions changed; stop sending rather than retrying forever. A 401 restarts authentication. A network timeout does not prove the server failed to save the message.

Do not persist private chat history in localStorage or a service-worker cache in v1. On logout clear in-memory private data and disconnect sockets. Offline mode can retain the static shell but must visibly distinguish cached public metadata from unavailable private content.

**Learning takeaway.** Reconciliation repairs transport gaps. Correct cursor design prevents both missing rows and duplicate display.

## 13 Permissions plans and moderation

| Action | Visitor | Eligible member | Owner or moderator | Staff |
| --- | --- | --- | --- | --- |
| Read public group metadata | Yes | Yes | Yes | Yes |
| Read or send group messages | No | Own active groups | Own active groups | Only audited authorized access |
| Create or RSVP to a plan | No | Own active groups | Own active groups | No implicit participation |
| Remove another group message | No | No | Within assigned group | Audited moderation |
| Start private chat | No | Accepted eligible unblocked pair | Same pair rule | No general bypass |
| Resolve reports or suspend | No | No | Group-level actions only | Explicit staff role |

Owners/moderators do not gain access to members' private conversations. Staff privileges are server-managed, require stronger account controls and are audited. A public profile directory of all local people is not part of v1; discover eligible members through shared groups and approved contexts.

Plans require a future start, group membership and a public/online venue description. Update an existing RSVP rather than inserting duplicates; cancellation changes plan state. Store the creator separately from attendance so creating a plan does not accidentally count twice. Date/time editing should notify existing attendees through durable notifications.

Reports capture target IDs, reason, reporter and only necessary evidence. Store a restricted evidence snapshot where needed so message deletion cannot destroy a pending abuse report. Maintain a review queue, status, responsible reviewer and resolution audit. Do not call an unstaffed Report button an operational moderation process.

Group bans revoke membership and future group-history access. Removing a connection disables future private reads/writes under this proposed policy. Retention for moderation and account deletion is a separate documented rule; do not equate hiding a record with deleting it everywhere.

**Learning takeaway.** Role checks need a resource scope. A group moderator is not a global administrator.

## 14 Deployment domains and release pipeline

**Figure 9 Separate static delivery from the API and database**

```mermaid
flowchart TB
  B["Browser · app.example.com"] --> C["Cloudflare Pages · React build"]
  B -->|API and Socket.IO| P
  CI["CI · test and build image"] -->|Deploy pinned image| A
  subgraph V["Small VPS · Docker Compose"]
    P["Caddy · api.example.com · HTTPS"] --> A["NestJS · one process · private port"]
  end
  A -->|TLS pooled SQL| D[("Neon PostgreSQL")]
  D -->|Direct encrypted daily export| K["Separate backup storage"]
```

[Editable SVG](diagrams/09-deployment.svg)

Serve the React build from Cloudflare Pages on the app host. Run Caddy and one NestJS container with Docker Compose on a small VPS; Caddy terminates HTTPS and proxies `/api`, `/auth` and `/socket.io` traffic on the API host. PostgreSQL remains on Neon, outside the small VPS.

Expose only HTTPS/HTTP redirect and restricted administration access. Do not publish the application container's internal port or any database port. Trust only the known reverse proxy when deriving client IP and secure-cookie behavior. Keep secrets on the server, never in Vite's public environment variables.

CI runs tests, builds a pinned container image off the VPS and pushes it to a registry. Deploy that exact image, run compatible migrations once with migration credentials, start it and check readiness. Single-instance restarts disconnect sockets; clients recover through section 12. Retain the previous image for rollback; database rollback is a separate decision.

Use the Neon pooled connection for normal traffic with a small pool, initially five connections, and a compatible direct connection for migrations/backups. Confirm transaction-pooling restrictions before relying on session-scoped SQL state. [R12]

**Social sharing.** A pure React SPA does not guarantee group-specific link previews. Add a small NestJS HTML share route on `go.example.com/g/:slug` with public title/description/image metadata and a link into React. Never include member-only text in Open Graph tags.

**Learning takeaway.** Frontend hosting, API hosting and database hosting can be separated without turning the application into microservices.

## 15 Costs capacity and growth decisions

**Figure 10 Grow in response to measured pressure**

```mermaid
flowchart TB
  A["Beta · one API and free DB within quotas"] -->|Measured memory, latency or quota pressure| B["Larger VM or paid database"]
  B -->|Single instance no longer sufficient| C["Multiple APIs with shared fan-out and rate limits"]
  C --> D["Separate jobs or search only for measured workloads"]
```

[Editable SVG](diagrams/10-growth.svg)

| Item | Beta baseline | Caveat |
| --- | --- | --- |
| Static frontend | Cloudflare Pages static requests at no charge | Builds, Functions and other products have separate limits |
| Backend | DigitalOcean 1 GiB example at USD 6 per month | Starting size only; profile actual NestJS and socket memory |
| Database | Neon Free within 1 GB and 100 CU hours monthly | Active compute and traffic can exhaust limits |
| Login | Google sign-in; no SMS delivery | Phone verification would be a new cost and flow |
| Additional | Domain, tax, backups, media and overages | Not included in the USD 6 baseline |

Provider prices and limits were checked on 25 October 2026 and may change. The earlier INR 800 to 1,200 monthly allowance is a planning budget, not a quote or full operating-cost guarantee. Current provider pages are authoritative. [R13, R14, R15]

Estimate message storage at 1 KB per row including a rough index allowance: 500 messages/day x 30 days x 1 KB is about 15 MB/month. This is a sizing assumption, not a measured database footprint; sessions, indexes, reports and retained history also consume space. Attachments would change the budget substantially.

Avoid constant database readiness probes, outbox polling and last-seen writes. They can keep serverless compute awake. Use an in-process liveness endpoint; perform bounded readiness checks at startup and database-dependent health checks sparingly. Cold starts and compute limits must be observed in beta. [R16]

Upgrade for measured pressure: sustained memory above roughly 70%, repeated OOM restarts, exhausted database quota, unacceptable p95 or insufficient recovery guarantees. Multiple backend instances require shared socket fan-out, consistent session access and correct load-balancer behavior; Redis is a possible later adapter, not a v1 requirement.

**Learning takeaway.** Free-tier limits are architectural constraints. Do not trade away backups or permission checks to keep a dashboard showing zero spend.

## 16 Security privacy and all age participation

Use TLS, parameterized queries, input limits, explicit CORS/Origin rules, CSRF protection and context-specific authorization. Sanitize rich content by avoiding HTML message rendering entirely in v1; render message bodies as text. Rate-limit login, requests, group creation, messages and reports. Keep initial single-instance limits bounded; multi-instance deployment needs shared enforcement.

Only public assets and the app shell belong in shared caches. Authenticated responses use private/no-store semantics. The user ID comes from the session, never from a caller-supplied sender field. Do not log message bodies, cookies, Google tokens, precise location or personal identifiers in analytics.

**All-age release dependency.** Define age-aware account permissions, a verified guardian-consent process where applicable, restricted discovery for minors and safe participation/moderation rules. Default adult/minor private contact to disabled. A Google account is not age verification, and a checkbox alone does not implement a guardian process. This document does not approve replacing the requirement with an 18+ product.

Keep eligibility data restricted and minimize collection. The exact guardian provider, consent evidence, deletion schedule, message retention and moderation response owner remain decisions to close before broad signup. Confirm applicable privacy/intermediary obligations and commencement dates against official publications and qualified review. [R18]

For deletion, revoke sessions immediately, mark the account pending deletion, remove discovery access, then process owned profile/media and identity data according to the documented policy. Preserve only justified, access-restricted moderation evidence; include backup expiry in the policy. Report request completion without claiming that external recipients' copies disappear.

**Learning takeaway.** Security is not an authentication library. Privacy and age requirements affect data models, chat permissions, staffing and release scope.

## 17 Failure handling observability and recovery

| Failure | Expected behavior |
| --- | --- |
| API process restarts | Existing sockets reconnect; sessions survive; history reconciles |
| Database unavailable or waking | Bounded timeout; clear retry; no false Sent status |
| Commit succeeds but response is lost | Same client ID returns the stored message on retry |
| Live hint lost | Foreground/reconnect reconciliation fetches missing history |
| Group ban races with send | Shared membership locking establishes a consistent outcome |
| Block races with private send | Shared pair lock orders the two operations |
| Google unavailable | Existing Aaspaas sessions continue; new login retries later |
| Free database quota exceeded | Visible degraded service; investigate and upgrade; no silent data loss |

Log structured request IDs, route/event names, status, duration and safe error codes. Measure API p95, error rate, message commit latency, open sockets, process RSS, event-loop lag, database pool wait and compute/storage quota. Avoid user-content analytics. Maintain alerts for restarts, failed backups and repeated send failures.

Proposed beta recovery targets are RPO 24 hours and RTO 4 hours after a destructive database loss, contingent on the backup/runbook being tested. A process restart is a different, usually shorter failure. These are design targets, not promises from a free provider.

Take an encrypted database dump daily to separate storage using appropriately scoped credentials. Check job exit status and backup age. Test restore into an isolated database before launch and monthly during beta: migrate if needed, compare counts, validate constraints and test login/session revocation. A successful upload is not proof of a restorable backup. [R17]

For restore, isolate traffic, restore, rotate affected secrets, revoke sessions if compromise is suspected, validate eligibility and restrictions, then reopen service. Keep the runbook and escalation contact with the repository.

## 18 HTTP and socket interface inventory

All private endpoints authenticate, authorize and validate input. Read endpoints never mutate state. Unsafe browser endpoints require CSRF protection. Use cursor and size limits; contract examples below are proposed interfaces, not deployed URLs.

| Method and route | Responsibility |
| --- | --- |
| GET `/auth/google` and `/auth/google/callback` | Start/complete OIDC transaction |
| GET `/api/me` and `/api/csrf` | Current account state and CSRF token |
| POST `/api/logout` | Revoke session and disconnect its sockets |
| GET `/api/localities` and `/api/groups` | Public locality and group discovery |
| POST `/api/groups` | Create a group and owner membership atomically |
| POST or DELETE `/api/groups/:id/membership` | Join or leave; enforce bans and ownership rules |
| POST `/api/pairs/:peer/request` | Create a pending connection request |
| POST `/api/pairs/:peer/accept` or `/decline` | Recipient decision |
| POST or DELETE `/api/pairs/:peer/block` | Set/remove the actor's directed block |
| GET or POST `/api/conversations/:id/messages` | Authorized cursor history or idempotent send |
| PUT `/api/conversations/:id/read` | Monotonic read cursor, clamped to visible history |
| POST `/api/groups/:id/plans` | Create a future group activity |
| PUT or DELETE `/api/plans/:id/rsvp` | Reversible attendance |
| POST `/api/reports` | Submit restricted moderation evidence |

Socket client events: `conversation.subscribe` and `conversation.unsubscribe`. Subscription verifies eligibility; arbitrary room names are never trusted. Server events: `conversation.changed`, `notification.changed`, `permissions.changed` and `session.expired`. Payloads contain minimal IDs/cursors rather than private text. Map each socket to a session for revocation and cleanup.

A message POST body contains `clientMessageId` and `body`. A success response contains stable `id`, `conversationId`, `seq` and `createdAt`. Common errors: 400 invalid input, 401 expired session, 403 denied, 409 conflicting idempotency key, 429 rate limited and 503 temporary dependency failure. Choose a consistent non-enumerating response for inaccessible resource IDs.

## 19 Implementation sequence and verification

**Slice 1 - identity and discovery.** Create the repository, NestJS modules, React shell, migrations, CI, Google callback, PostgreSQL sessions, CSRF and locality/group discovery. Verify exact-origin cookies in a real staging browser. Seed only clearly labeled test accounts/groups outside production.

**Slice 2 - first complete group journey.** Open a group link, sign in, complete eligible onboarding, join and send one message. Add sequence allocation, idempotency, cursor history, socket invalidations and reconnect recovery. This is the first vertical slice, not six disconnected screens.

**Slice 3 - private contact and community tools.** Implement request/accept/decline/block transactions, private permissions, Plans/RSVP, report handling, moderator controls and account deletion. Close age/guardian and staffing decisions before broad participation.

**Slice 4 - beta release.** Exercise low-bandwidth and Google embedded-browser paths, PWA install, deployment rollback, database restore, monitoring and cost limits. Invite a small audience through online local handles. Use real, consented groups; never copy the prototype's fake counts into production.

| Test type | Critical cases |
| --- | --- |
| Unit | Permission predicates, transitions, input and cursor validation |
| PostgreSQL integration | Duplicate sends, crossed requests, accept/block/send races, RSVP uniqueness |
| API security | Nonmember history, foreign conversation IDs, forged sender/role, CSRF and revoked session |
| Socket | Unauthorized subscription, forbidden Origin, logout/ban, dropped hints and reconnect |
| Browser | Google callback, onboarding, locality, join, chat, request, Plans and Hindi layouts |
| Load and recovery | 25 connected clients, bounded send bursts, cold DB, OOM/restart and restore |

**Review invariant.** A successful UI demonstration is not evidence that a forbidden API call fails. Test with at least two unrelated users and direct HTTP/socket requests.

## 20 Decision record and learning exercises

| Decision | Reason | Revisit when |
| --- | --- | --- |
| NestJS modular monolith | Fits existing skills and related permission-heavy features | Independent ownership or measured scaling requires separation |
| PostgreSQL and Drizzle | Transactions, constraints and explicit relational queries | A concrete workload needs an additional store |
| Google plus opaque sessions | Avoid SMS expense; make revocation explicit | Audience needs another identity method or a native client |
| HTTP writes and socket hints | One mutation path with durable history and recoverable delivery | Measured latency or event guarantees justify another design |
| Managed free database plus small VPS | Reduce initial infrastructure bill | Quota, uptime or latency makes the trade-off unsuitable |
| No background outbox in v1 | Avoid continuous database activity; accept recoverable live gaps | Guaranteed asynchronous work, push or integrations are required |

**Exercises.** Trace a send that commits just before a server crash. Explain how the sender retries and the recipient catches up. Then reverse the commit order of a send and a block: identify the common lock and expected outcome in each case.

Sketch what changes with two API instances. Identify which state is already shared in PostgreSQL and which socket/rate-limit state is local. Explain why simply starting a second container is not a complete scaling design.

Finally, describe why a Google-verified account is not proof of Dhampur residence, why a received socket hint is not a read receipt, and why a session cookie needs CSRF protection. These distinctions are useful beyond this app.

Open decisions before implementation proceeds to launch: final domain, exact OAuth/session libraries, provider regions, backup storage, retention/deletion policy, guardian flow, moderator ownership and initial upload limits. This document records a proposed system; it does not claim these choices are already implemented.

## 21 Glossary for further study

| Term | Meaning in this design |
| --- | --- |
| Modular monolith | One deployable application with explicit internal feature boundaries. |
| OIDC and OAuth | OpenID Connect supplies identity on top of OAuth authorization flows; use validated identity claims for login. |
| Session and JWT | A session is login state. JWT is a token format; this design uses a random opaque session token instead. |
| Origin and site | Origin includes scheme, host and port. HTTPS sibling subdomains can be same-site while remaining different origins. |
| CSRF | A hostile site tricks a browser into sending an authenticated action; cookies alone do not prevent it. |
| PK and FK | Primary key identifies a row. Foreign key links a row to an existing parent record. |
| Transaction and row lock | A transaction commits changes together. A shared locking protocol orders conflicting changes on a row. |
| Idempotency | Repeating one logical request produces one stored result, including after an uncertain timeout. |
| Cursor and sequence | A cursor marks progress. The per-conversation sequence orders committed messages for reliable catch-up. |
| p95 and SLO | p95 is the latency below which 95 percent of measured requests fall. An SLO is a service target under stated conditions. |
| RPO and RTO | RPO limits acceptable data loss after disaster; RTO targets time to restore service. A daily backup permits up to 24 hours of loss. |
| CU hours | Compute units multiplied by active time; a database allowance is not a count of users or messages. |
| Outbox | A durable record written with a business change so a worker can retry asynchronous delivery. Deferred here to avoid constant polling. |
| Reconciliation | Reading durable state again to repair missed live notifications or stale browser state. |

Use these terms to explain the diagrams in your own words before translating the design into framework code. The goal is to understand the invariant each component protects, not simply to reproduce its name.

## 22 References and source notes

Architecture decisions, targets, schema and policies in this document are recommendations for Aaspaas. The references below explain the underlying platform behavior. Accessed 25 October 2026. Recheck pricing and policy details before provisioning or launch.

- R1 NestJS introduction and modules: https://docs.nestjs.com/
- R2 NestJS WebSocket gateways: https://docs.nestjs.com/websockets/gateways
- R3 Google OpenID Connect: https://developers.google.com/identity/openid-connect/openid-connect
- R4 Google web server authorization flow: https://developers.google.com/identity/protocols/oauth2/web-server
- R5 NestJS sessions and production store warning: https://docs.nestjs.com/techniques/session
- R6 OWASP Session Management Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html
- R7 NestJS CSRF guidance: https://docs.nestjs.com/security/csrf
- R8 Socket.IO CORS and WebSocket origin admission: https://socket.io/docs/v4/handling-cors/
- R9 PostgreSQL constraints: https://www.postgresql.org/docs/current/ddl-constraints.html
- R10 PostgreSQL transaction isolation: https://www.postgresql.org/docs/current/transaction-iso.html
- R11 Socket.IO ordering and arrival guarantees: https://socket.io/docs/v4/delivery-guarantees/
- R12 Neon connection pooling: https://neon.com/docs/connect/connection-pooling
- R13 DigitalOcean Droplet pricing: https://www.digitalocean.com/pricing/droplets
- R14 Neon pricing and free-tier allowances: https://neon.com/pricing
- R15 Cloudflare Pages static request pricing: https://developers.cloudflare.com/pages/functions/pricing/
- R16 Neon scale to zero: https://neon.com/docs/introduction/scale-to-zero
- R17 PostgreSQL SQL dump and restore: https://www.postgresql.org/docs/current/backup-dump.html
- R18 MeitY DPDP Rules publication: https://www.meity.gov.in/documents/act-and-policies/digital-personal-data-protection-rules-2025
