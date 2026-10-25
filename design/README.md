# Aaspaas soft theme

The implemented theme follows `reference/aaspaas-soft-theme-approved.png` and the purple wordmark reference. Source: `apps/web/src/App.tsx` and `apps/web/src/styles.css`.

Discovery now lists real database-backed groups in a two-column desktop / single-column mobile layout. Mobile has horizontal filters and bottom navigation. Creating, joining, leaving and My groups use real API calls. Examples are available only behind an explicit toggle; their Chat, About and Plans panels remain illustrative. Google sign-in and profile onboarding need local OAuth credentials. Real group messaging, personal connections and RSVP are not implemented.

Photos are generated illustrative imagery, stored locally as WebP; they do not establish that real groups or venues exist. Original PNGs are preserved in `assets-original/`.

Screenshots in `screens/` are taken from the running app. The approved generated reference is a direction, not a pixel-for-pixel implementation or an implemented authentication/messaging system.

Onboarding QA screenshots use an isolated browser account fixture, as noted in `docs/google-login-setup.md`. They do not show a real signed-in Google account.

The create-group and real-group-detail screenshots use temporary isolated PostgreSQL QA fixtures. They are removed after browser verification; see `docs/groups.md`.
