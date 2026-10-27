# Aaspaas

Find local people through shared interests, with communities around places and activities.

## Development setup

Requires Node.js 24.11 or newer within the Node 24 line, npm 11, and Docker with Compose. Dependencies are pinned in the committed lockfile. Run commands from this folder.

```sh
nvm use
npm ci
npm run setup
npm run db:up
npm run db:migrate
npm run dev
```

- Web: http://localhost:5173
- API liveness: http://127.0.0.1:3001/api/health
- Database readiness: http://127.0.0.1:3001/api/ready
- PostgreSQL: `127.0.0.1:5433`, database `aaspaas`.

`npm run setup` generates an ignored `.env` with separate random local admin/application passwords and preserves an existing file. The database starts in Docker with a named persistent volume. The API connects as `aaspaas_app`, which cannot create tables or roles; migrations use the admin connection. These are development credentials, not a production provisioning procedure.

The API starts without requiring an immediate database connection. `/api/health` never queries the database. `/api/ready` explicitly tests it; do not use that endpoint for frequent production liveness probes against a serverless database.

## Workspace layout

```text
apps/web/              React, Vite, Tailwind and the Aaspaas interface
apps/api/              NestJS with its Express adapter and Drizzle
packages/contracts/    Shared Zod contracts and TypeScript types
infra/postgres/        Local runtime-role initialization
scripts/               Environment setup and integration smoke command
brand/                 Selected logo assets
design/                Design previews and handoff notes
system-design/         Architecture document and editable diagrams
```

The database includes a locality hierarchy, Google accounts, profiles, browser-bound OAuth transactions and server-side sessions. Google login, profile onboarding/editing and logout are implemented, including a required private birthday for the 18+ pilot, optional gender and server-calculated age. Configure your Google web OAuth client using [the setup guide](docs/google-login-setup.md). Credentials are intentionally absent from Git.

The home screen is people-first: adults (18+) explicitly opt in to shared-interest discovery, send connection requests, and chat privately after acceptance. DOB and email stay private; optional preferences work both ways. Blocking/removing revokes chat access. See [the people and chat guide](docs/people-and-chat.md). Signup and groups remain available without this adult-only discovery feature. Profiles can optionally choose up to ten specific interests, such as SSC preparation, gym or coding. Discovery prioritizes shared specific choices and supports topic filters; [implementation guide](docs/specific-interests.md).

Explore and My groups use real PostgreSQL groups and memberships. Signed-in users with completed profiles can create, join and leave groups. See [the groups guide](docs/groups.md) for permissions and verification. Illustrative communities are available behind a clearly labelled toggle; group text chat is available to joined members. Socket.IO, Plans remain an upcoming milestone. Group and direct chats currently use HTTP polling. Connections has Chats, My connections and Requests, compact rows, server-side search and 25-record cursor pagination without the old 200-contact cutoff.

Reporting for people, groups and individual messages is available, with a moderator-only review queue, audit notes and reversible message/group/account actions. See [moderation setup](docs/moderation.md) and the [first-release checklist](docs/first-release-checklist.md). Moderator access must be explicitly granted through the operator CLI.

Account deletion is available from Settings with a typed confirmation, owned-group impact preview, session/message cleanup and a 90-day moderation-case retention workflow. See [account deletion](docs/account-deletion.md).

The interface supports English / हिंदी from the header before login and Settings after login, with a saved device preference and Hindi interest search. Profile names, group content and chat text stay as written. See [language and usability](docs/language-and-usability.md).

## Useful commands

| Command                         | Purpose                                                                              |
| ------------------------------- | ------------------------------------------------------------------------------------ |
| `npm run dev`                   | Build/watch shared contracts and run both apps                                       |
| `npm run dev:api`               | Run only the API with Nest watch mode                                                |
| `npm run dev:web`               | Run only the frontend                                                                |
| `npm run build`                 | Compile contracts/API and build frontend assets                                      |
| `npm run check`                 | Build, lint, run unit/API tests and check formatting                                 |
| `npm run deletion:smoke`        | Verify atomic account deletion, shared-group cleanup and report retention            |
| `npm run retention:purge`       | Remove expired report cases and review history (operator command)                    |
| `npm run moderation:smoke`      | Verify reports, moderator permissions, actions, reversals and privacy                |
| `npm run admin:grant -- <uuid>` | Grant moderator access to an existing account (operator only)                        |
| `npm run people:smoke`          | Verify opt-in discovery, request permissions, private chat, blocking and persistence |
| `npm run groups:smoke`          | Verify real HTTP group APIs and PostgreSQL membership invariants                     |
| `npm run auth:smoke`            | Exercise real PostgreSQL auth/session transactions with a stubbed Google provider    |
| `npm run smoke`                 | Verify built API against the running local database and restricted role              |
| `npm run db:generate`           | Generate a SQL migration after editing the Drizzle schema                            |
| `npm run db:migrate`            | Apply checked-in migrations with the admin connection                                |
| `npm run db:stop`               | Stop PostgreSQL while retaining its volume                                           |
| `npm run db:down`               | Remove the PostgreSQL container/network while retaining its volume                   |

The Vite development proxy forwards `/api` to NestJS, avoiding separate browser origins for local API calls. A production frontend should set `VITE_API_BASE_URL` to its public API base and `WEB_ORIGIN` on the API to the exact frontend origin. Only `VITE_` variables enter the browser bundle; never put database or OAuth secrets in them.

The API uses the TypeScript compiler and Node watch mode directly, so it does not need the Nest CLI or its Angular scaffolding dependencies. Shared contracts compile in their own watch process; the API restarts when imported output changes. Google credentials stay in the root `.env`. Profile/logout writes enforce exact Origin and session-bound CSRF checks. Groups, connection requests and message routes enforce their own resource permissions; CORS alone is not authorization.

## Database troubleshooting

- Start Docker before `npm run db:up`. Change `POSTGRES_PORT` and both local connection URLs together if port 5433 is occupied.
- Initialization scripts run only when the database volume is empty. Editing passwords in `.env` does not change credentials inside an existing volume; rotate the database roles deliberately rather than deleting data.
- Build the apps and apply migrations before `npm run smoke`. The smoke command starts its own temporary API port and shuts it down afterward.
- Do not run `docker compose down -v` unless you intend to erase the local database. Neither standard stop command removes the volume.
- CI is configured to run the same checks and a real PostgreSQL smoke check after the repository is pushed to GitHub. The GitHub remote is configured; no public deployment is configured.

## App design images

- [Hindi desktop](design/screens/aaspaas-hindi-desktop.png)
- [Hindi mobile](design/screens/aaspaas-hindi-mobile.png)
- [Hindi dark mode](design/screens/aaspaas-hindi-dark.png)
- [Hindi profile](design/screens/aaspaas-hindi-profile.png)

- [Account deletion desktop](design/screens/aaspaas-account-deletion-desktop.png)
- [Account deletion mobile](design/screens/aaspaas-account-deletion-mobile.png)
- [Account deletion dark mode](design/screens/aaspaas-account-deletion-dark.png)

- [Report dialog](design/screens/aaspaas-report-dialog.png)
- [Moderation queue](design/screens/aaspaas-moderation-desktop.png)
- [Moderation dark mode](design/screens/aaspaas-moderation-dark.png)

- [Specific interests profile](design/screens/aaspaas-specific-interests-profile.png)
- [Specific interests discovery](design/screens/aaspaas-specific-interests-discovery.png)
- [Specific interests mobile](design/screens/aaspaas-specific-interests-mobile.png)
- [Specific interests dark mode](design/screens/aaspaas-specific-interests-dark.png)

- [Current desktop](design/screens/aaspaas-desktop.png)
- [Current mobile](design/screens/aaspaas-mobile.png)
- [Current dark mode](design/screens/aaspaas-dark.png)
- [People discovery with temporary QA profiles](design/screens/aaspaas-people-example.png)
- [Paginated connections desktop](design/screens/aaspaas-connections-desktop.png)
- [Paginated connections mobile](design/screens/aaspaas-connections-mobile.png)
- [Paginated connections dark mode](design/screens/aaspaas-connections-dark.png)
- [Connections with temporary QA profiles](design/screens/aaspaas-connections-example.png)
- [Private chat with temporary QA profiles](design/screens/aaspaas-private-chat-example.png)
- [Live group chat](design/screens/aaspaas-group-chat-live.png)
- [Group chat mobile](design/screens/aaspaas-group-chat-mobile.png)
- [Group chat dark mode](design/screens/aaspaas-group-chat-dark.png)
- [Create group example](design/screens/aaspaas-create-group-example.png)
- [Real group detail with temporary QA data](design/screens/aaspaas-live-group-example.png)
- [Sign-in state](design/screens/aaspaas-sign-in.png)
- [Onboarding example (temporary QA profile)](design/screens/aaspaas-onboarding-example.png)
- [Profile desktop](design/screens/aaspaas-profile-desktop.png)
- [Profile dark mode](design/screens/aaspaas-profile-dark.png)
- [Optional connection settings](design/screens/aaspaas-profile-connections.png)
- [UI usability review](docs/ui-usability.md)
- [Group conversation preview](design/screens/aaspaas-group-chat.png)
- [Approved soft theme reference](design/reference/aaspaas-soft-theme-approved.png)

## Brand

Aaspaas (आस-पास): local people connected through shared interests.

- [Purple wordmark](brand/purple/aaspaas-wordmark.png)
- [App icon](brand/purple/aaspaas-icon.png)
- [Asset notes](brand/README.md)

The project directory is `aaspaas`. Active configuration uses the `aaspaas` database, `aaspaas_admin` and `aaspaas_app` roles, the `aaspaas_postgres_data` Docker volume and `@aaspaas` packages. The previous database volume is retained as a rollback copy after the local name migration.

## Pilot policies

An 18+ pilot has been selected. [Draft policy documents and implementation gaps](docs/policies/README.md) record the decision, remaining grievance/provider details and retention review. These are working drafts, not published terms. The app now presents an 18+ statement before Google sign-in and requires a private adult birthday before authenticated participation. This is self-declared age, not verified identity.

## System design

- [Reading copy](aaspaas-system-design.pdf)
- [Editable Markdown](system-design/aaspaas-system-design.md)
- [Individual SVG and Mermaid diagrams](system-design/diagrams/)
- [Complete source archive](aaspaas-system-design-v1.zip)

The system-design folder includes the prose source, diagram definitions and PDF build script. See its README for rebuilding. The selected architecture is React, NestJS, PostgreSQL, Socket.IO and Google login with server-side sessions.

Previous Kithro branding, mockups and documents are preserved in `archive/branding-kithro/`. The reference HTML fragment relies on the conversation preview runtime; it is not a standalone production application. Communities are examples and no backend has been deployed.

## Help, policies and deployment preparation

Direct URLs `/help`, `/privacy`, `/terms` and `/community-guidelines` support English/Hindi and are linked from sign-in, Settings and the footer. Support is **aaspaas.hello@gmail.com**; the confirmed individual operator is **Deepak Kumar**. Policy pages remain clearly marked previews until retention, provider and final grievance details are complete. No acceptance of unpublished terms is recorded.

Production uses a single HTTPS frontend/API origin. Configure explicit `TRUSTED_PROXY_CIDRS` for the actual ingress, keep the API private and use the provided Nginx template only for its documented single-host topology. See [deployment and recovery](docs/deployment-and-recovery.md). `npm run recovery:smoke` verifies migrations, real backup/restore and deletion reconciliation on disposable local databases; it does not configure production backup scheduling or a durable deletion journal.

## Regional audience

Aaspaas targets **NCR and Western UP**, with local-first discovery, regional location suggestions and custom village/area entry. See [regional coverage](docs/regional-coverage.md). Existing Bijnor/Dhampur profiles remain supported.
