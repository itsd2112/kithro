# Aaspaas soft theme

The implemented theme follows `reference/aaspaas-soft-theme-approved.png` and the purple wordmark reference. Source: `apps/web/src/App.tsx` and `apps/web/src/styles.css`.

Discovery supports live local filters and a readable two-column desktop / single-column mobile layout. Mobile has horizontal interest filters and bottom navigation. View group opens sample Chat, About and Plans panels with keyboard-accessible tabs and focus return. Chat has no bottom navigation overlay. Google sign-in and profile onboarding are implemented and need local OAuth credentials. Memberships, sending and RSVP remain unavailable pending their backend milestones; all community information is labelled as examples.

Photos are generated illustrative imagery, stored locally as WebP; they do not establish that real groups or venues exist. Original PNGs are preserved in `assets-original/`.

Screenshots in `screens/` are taken from the running app. The approved generated reference is a direction, not a pixel-for-pixel implementation or an implemented authentication/messaging system.

Onboarding QA screenshots use an isolated browser account fixture, as noted in `docs/google-login-setup.md`. They do not show a real signed-in Google account.
