# English and Hindi interface

Aaspaas shows an **English / हिंदी** selector in the header before login. Signed-in users change language through Account menu → Settings → Language; their header stays simple. English is the default. An explicit choice is saved on that device and synchronized with other same-origin tabs. It does not change the account's profile or create a duplicate locality/interest. With blocked browser storage, the choice still works for the current visit.

## Coverage

The interface translates navigation, public onboarding/sign-in instructions, profile and location/birthday fields, category/specific-interest labels, discovery filters, requests, connection rows, private/group chat controls, group creation/membership, settings, appearance, reporting, moderation and account-deletion instructions. Known validation and API errors are translated at render time; a new/unrecognized server message falls back to its original English text until a Hindi entry is added.

Names, custom locations, group titles/descriptions, purpose text, messages, report evidence and free-text notes remain as written. The service does not send them to a translation provider. System moderation notices use an explicit `removed` DTO flag so text that happens to equal the English notice remains user content. The Aaspaas logo artwork is unchanged.

Switching language rerenders existing screens without resetting typed profile fields, birthday selections, interests, chat drafts or navigation state. Canonical enum values, topic IDs, field IDs, API paths, CSRF/session tokens and the `DELETE` confirmation remain unchanged. Hindi describes that confirmation explicitly. Specific-interest search accepts both shared catalog English and Hindi labels, including across the full connections list.

The document language and title follow the choice. Dates use the chosen Indian English/Hindi locale. Hindi headings use normal letter spacing and comfortable line heights with local Devanagari-capable system fonts; no remote font or extra paid service is introduced. Header controls fit 320–1140px layouts, and native language selects remain keyboard accessible. Existing palette and logo treatment remain in place.

## Implementation

- `apps/web/src/i18n.tsx`: supported preferences, context, safe dictionary lookup/interpolation, storage synchronization, document language and locale.
- `apps/web/src/locales/hi.ts`: Hindi interface dictionary keyed by English source labels. Missing keys retain the English source; interpolation does not recursively translate user values or render HTML.
- `LanguageSelector`: reusable native control used in the header and Settings.
- `specificInterestCatalog`: shared stable IDs plus English/Hindi display/search labels. No database migration is required.

Adding or changing a translated UI phrase should include a dictionary entry. Unit checks walk static translation calls for missing Hindi entries and verify catalog labels, language fallback, interpolation and safety copy. Dynamic content should be inserted as a value or rendered directly, rather than used as a dictionary key.

## Verification

```sh
npm run check
npm run people:smoke
```

The language tests verify English compatibility, Hindi labels, canonical profile/topic values, fallback/prototype-key safety, interpolation, catalog consistency, dictionary coverage and explicit deletion/18+ wording. The real HTTP/PostgreSQL people smoke verifies Hindi catalog search in discovery and connections alongside existing authorization and pagination behavior.

Browser verification uses isolated temporary sessions for language persistence, tab synchronization, blocked storage, guest sign-in, profile drafts and canonical saves, Hindi search, connection request/acceptance, unchanged user content, private/group messages, reporting and translated deletion review. Header/control bounds and layouts are checked at 320, 390, 700, 900 and 1140px in light/dark modes. Screenshots under `design/screens/aaspaas-hindi-*` contain temporary QA users removed after testing.

Actual native-device keyboard/font testing and sessions with Dhampur residents remain part of the pilot. A review by local Hindi speakers can further refine phrasing without changing storage or permissions.
