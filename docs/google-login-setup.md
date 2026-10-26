# Google login and profile onboarding

Google authorization-code login, PostgreSQL sessions, profile onboarding and logout are implemented. There is no signup age gate. Adults (18+) can now explicitly opt in to people discovery and accepted private connections; see [people-and-chat.md](people-and-chat.md). Groups remain available with a completed profile; see [groups.md](groups.md). Birthdays are self-declared, not age verified. Member-only group text chat is available; Plans are future work.

## Configure local Google login

1. Open [Google Cloud Console](https://console.cloud.google.com/) and select or create a project for Aaspaas.
2. In Google Auth Platform, configure Branding and Audience. For local development use an External audience in Testing and add your own Google email as a test user.
3. Under Clients, create an OAuth client of type **Web application**. Add this exact **Authorized redirect URI**:

   ```text
   http://localhost:5173/api/auth/google/callback
   ```

   This is a server authorization-code flow; a JavaScript-origin entry is not required by this implementation.

4. Set these existing keys in the ignored root `.env`. Do not paste your secret in chat, commit it, or use a `VITE_` prefix.

   ```dotenv
   GOOGLE_CLIENT_ID=your-web-client-id.apps.googleusercontent.com
   GOOGLE_CLIENT_SECRET=your-web-client-secret
   GOOGLE_REDIRECT_URI=http://localhost:5173/api/auth/google/callback
   WEB_ORIGIN=http://localhost:5173
   ```

5. Apply migrations with `npm run db:migrate`, then restart `npm run dev`. Open **http://localhost:5173/**.
6. Choose Sign in → Continue with Google, complete Google's login and return to Aaspaas. Enter a name, town/village, district and one or more interests. Specific interests are optional within the selected categories, with up to ten choices. See [specific interests](specific-interests.md). Date of birth and gender are optional and can be removed later. Custom village names and Hindi text are accepted.
7. Refresh to confirm the profile/locality persists. Open My profile to edit or sign out.

Use `localhost` consistently. Starting sign-in at `127.0.0.1` redirects to the configured callback origin before creating the browser-bound login transaction. A mismatched callback URL in Google Cloud will prevent sign-in. Redirects after login always go to configured `WEB_ORIGIN`; user-supplied return URLs are not accepted.

When both Google credential fields are empty, the rest of the app runs normally. The sign-in dialog explains that sign-in is being set up, and Google registration is disabled. There is no developer bypass, fake login or demo account endpoint. Half-configured credentials fail validation on startup.

## Endpoints

| Method | Path                        | Behavior                                                                                        |
| ------ | --------------------------- | ----------------------------------------------------------------------------------------------- |
| GET    | `/api/auth/session`         | Current private profile + CSRF token, or anonymous result; always no-store                      |
| GET    | `/api/auth/google`          | Start browser-bound OAuth with state, nonce and PKCE                                            |
| GET    | `/api/auth/google/callback` | Consume transaction, verify Google identity, create/rotate session, redirect                    |
| PUT    | `/api/auth/profile`         | Validate/save own profile, optional birthday/gender and interests; exact Origin + CSRF required |
| POST   | `/api/auth/logout`          | Revoke current session and clear cookie; exact Origin + CSRF required                           |

## Security and data model

- `accounts.google_subject` is unique. Accounts are never automatically linked by email. A verified email is required, but is private account data rather than a public profile field.
- `profiles` stores display name, free-text town/village and district, interests, optional birthday and gender, visibility, a connection purpose and onboarding completion. Age is derived on the server. Future/impossible dates and invalid genders are rejected; clearing birthday/gender sends null. Caller-supplied age is ignored. DOB and email are owner-only; opted-in adult discovery exposes name, age, optional gender, locality, interests and purpose to eligible signed-in adults. Visibility defaults off and requires an adult DOB plus a purpose. Optional gender preferences (`any`, `female`, `male`, `non_binary`) stay private and filter new discovery/requests in both directions alongside shared interests. Clearing/changing DOB to an ineligible date clears visibility and preference. Profile edits lock the row; request/chat authorization rechecks adult eligibility. Age remains self-declared. Locality text is an initial implementation; curated `localities` provides a future hierarchy. Profile edits ignore caller-supplied IDs, email, roles and other unknown fields.
- `oauth_transactions` stores hashed state/browser tokens, a random nonce, server-held PKCE verifier and a ten-minute expiry. Callback consumption uses one atomic DELETE RETURNING with state + browser binding + expiry; each transaction works once.
- Google’s official authentication library verifies ID-token signatures, issuer, audience and expiry. The app additionally checks nonce, stable subject and verified email. Google access/refresh/ID tokens are never persisted or returned to the frontend.
- `sessions` stores SHA-256 hashes of 256-bit opaque session tokens and separate random CSRF tokens. Sessions expire after a fixed seven days. No sliding/idle extension is implemented in this milestone. Expired records are pruned during later login operations; expiry is enforced even before pruning.
- Cookies are HttpOnly, host-only, Path=/ and SameSite=Lax. Production additionally requires HTTPS, Secure and the `__Host-` prefix. Local HTTP development uses unprefixed cookies.
- The browser keeps the CSRF token in React memory and sends it with writes. No auth token is stored in localStorage/sessionStorage. Logout revokes the database record, not just the browser cookie.
- Login creation is rate limited to ten attempts per client IP per ten minutes in each API process. This is a basic local/beta safeguard, not a distributed limiter. Behind a trusted reverse proxy, configure trusted client IP forwarding deliberately; otherwise requests share the proxy IP. Multi-instance deployment needs a shared/edge limiter.
- Database/provider failures are converted to generic client responses. Auth handlers do not log provider codes, tokens, secrets or profile SQL values.

For deployment, use same-origin routing or same-site frontend/API subdomains with exact CORS origin, HTTPS and matching callback configuration. Unrelated frontend/API domains are not supported by the SameSite=Lax cookie setup. Public launch still needs the remaining permission, moderation, account/privacy and participation work described in the system-design document.

## Verification

```sh
npm run check
npm run smoke
npm run auth:smoke
```

`auth:smoke` uses real PostgreSQL and isolated accounts that are deleted afterwards. It verifies transactions, single-use login, unique accounts under concurrent login, rollback, profile persistence, rotation, expiry and revocation. Its Google exchange is stubbed; this is not evidence of a real Google login.

Browser QA covers anonymous/unconfigured sign-in and uses isolated network fixtures for onboarding/edit/logout until real Google credentials are supplied. `design/screens/aaspaas-onboarding-example.png` is explicitly a fixture-backed example; `aaspaas-sign-in.png` shows the actual unconfigured sign-in state.

A complete Google round trip remains to be checked with your configured web OAuth client. Local checks do not establish production readiness.

Sources: [Google OpenID Connect](https://developers.google.com/identity/openid-connect/openid-connect), [official Node.js auth library](https://github.com/googleapis/google-auth-library-nodejs), [OAuth2Client reference](https://googleapis.dev/nodejs/google-auth-library/latest/classes/OAuth2Client.html).
