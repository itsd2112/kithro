# UI usability review

The interface keeps the soft purple identity while making the next action explicit. This pass covers sign-in, profile setup/editing, people discovery, connections, private chat, group discovery and group creation.

## Forms

- Profile essentials come first: name → district → town/village → interests. English and Hindi are available through a device-persisted selector. Hindi mode translates the form labels and validation text; canonical saved values and typed drafts stay unchanged. See [language support](language-and-usability.md).
- District and town use native selects with consistent styling. The starter list covers the initial launch areas; “Other district” and “My town / village isn’t listed” allow any English or Hindi place name. A missing village is never a dead end. Both profile and group forms reuse the same controls.
- Optional 18+ connection settings are in a clearly labelled disclosure. Existing birthday/discovery settings open it initially. Everyone can save the required profile details without completing this section.
- Birthday uses separate day/month/year selectors plus a clear action. Incomplete, future and impossible dates show an inline error. DOB remains optional and server eligibility rules are unchanged.
- Interests are large selectable cards with examples, native checkboxes and visible selection ticks. Checkbox focus is shown on its entire card.
- Field-specific errors include an invalid outline and associated message. Submitting opens any containing disclosure and focuses/scrolls to the first invalid control. Required fields and optional details are distinguished.
- Group creation uses the same location fields and validation behavior, with purpose character counts. Purpose line breaks are normalized to spaces before submission.
- Native controls remain keyboard and touch usable. Form text is 16px on mobile to avoid input zoom; controls are at least 44–48px high.

## Appearance

Settings has an Appearance selector with System (default), Light and Dark. An explicit choice overrides device appearance, persists in browser storage and syncs across tabs. System follows live device changes. A small public boot script applies the saved palette before React paints; controls and the logo use the same resolved theme. When browser storage is blocked, selection still works for the current visit. Header layouts were checked from 320 to 1140px.

## Larger connection lists

Connections has Chats, My connections and Requests (Received/Sent). Compact rows show relevant details, Chat or request actions, and an options menu. Search and interest filters cover the full selected section in the database. Pages load 25 items, with Load more; totals are section totals, not unread indicators. The first page refreshes quietly and further loaded pages stay stable until Refresh. The actual browser flow was verified with 205 temporary database contacts, including searching beyond the first 200 before loading them.

## Account menu

The signed-in name/avatar opens an account menu with My profile, Settings and Log out. It supports arrow keys, Tab, Escape, outside clicks and responsive positioning. Settings provides appearance, discovery status, a link to edit profile/preferences and the private Google account email. Appearance changes apply across the app, and System mode continues to follow the device after leaving Settings. Logout uses the existing Origin/CSRF-protected endpoint, clears private UI state only after success and displays a retry message on failure. Browser testing verified actual PostgreSQL session revocation and anonymous state after refresh.

## Navigation and connecting

- People nearby, Connections and Groups share one persistent desktop/mobile navigation and one auth session. Groups has its own Explore groups / My groups sub-navigation. Global tabs stay available inside group details, profile and chat.
- The home heading explains the product directly. Signed-in users get a smaller introduction so people and filters appear sooner. Connections open directly on requests/accepted connections rather than repeating the landing hero.
- Search fields have bounded input lengths, native search behavior and clear filter reset. Groups also offer All areas.
- A Connect card explains that it sends a request and chat opens after acceptance. Sending/accepting show progress; acceptance says “Accept request”.
- Block/remove use an accessible confirmation dialog with the exact consequence and a Cancel action.
- Tab content stays still: no whole-page fade/slide or forced remount. Selection uses colour/underline and fixed font weights. Visible focus and reduced-motion support remain.
- Sign-in, create-group and connection-confirmation dialogs wrap Tab/Shift+Tab, support Escape, choose an initial focus and restore focus to the trigger on close. A skip-to-content link is available to keyboard users.
- New screen headings receive focus when appropriate. Private chat supports Ctrl/Command+Enter to send; ordinary Enter remains a newline. Incoming messages follow the bottom only when the reader is already near it, preserving older-message reading position.

## Verified locally

- Real Chrome and PostgreSQL with isolated temporary QA accounts: public sign-in focus; required profile errors; district/custom Hindi village selection; keyboard Tab and Space; collapsed optional settings; incomplete/impossible birthday; opt-in and purpose validation; saved profile persistence; clearing DOB disables discovery; real group creation.
- Dialog Tab wrapping, Escape/trigger restoration, navigation heading focus and reduced motion.
- Light/dark profile screens and 320, 390, 600, 900 and 1140px layouts.
- Two accounts: discovery → request → acceptance → two-way persisted chat → block/revocation → unblock isolation; long-chat scroll behavior and keyboard sending.
- Standard build/lint/unit checks. Screenshots contain temporary QA profiles, not real community members.

A native Android/iOS device test and user sessions with local residents are still useful follow-ups; desktop Chrome viewport tests do not replace those.

## Stable tab switching

Connection and group workspaces remain mounted after their first visit and are hidden when inactive. Their network work pauses while hidden. Cached results are scoped to the current account and bounded to twelve queries per workspace; logout/account changes unmount and clear them. Returning to a cached tab shows its content immediately, with background revalidation on the first page. Expanded pages remain expanded until explicit refresh or a relevant mutation. Search/interest/direction state is remembered per section.

Uncached queries show static, height-reserved placeholders; active lists are not cleared during background refresh. Counts retain their last known values instead of resetting to zero. A stable scrollbar gutter and non-changing tab font weights avoid horizontal shifts. The Groups area row keeps its height between Explore and My groups.

Controlled browser testing used 350ms API delays: cached Chats, My connections and Groups return transitions had zero empty-content frames and no page animation. Real PostgreSQL browser checks also covered 205 contacts, retained expanded pages, group creation/membership, query isolation and logout cleanup.

## English / हिंदी

Before login, the header exposes the native language control. After login, it is available in Settings. A saved choice synchronizes across tabs and works for the current visit if storage is blocked. Core navigation, forms, discovery, requests, chat controls and safety flows are translated; user-authored names, messages and evidence are preserved. Hindi headings and narrow-screen header controls have dedicated spacing checks. Local native-device and resident testing remains part of the pilot.

## Compact returning-member profile

Existing members now see three short summary cards: Basic details, Your interests and Connections. Name/location/age, selected category chips with a short topic summary, and discovery status appear without showing editable birthday, gender or preference controls.

Only the chosen section opens. Save changes appears only when values differ from the saved profile; category/topic order alone does not mark it changed. Other sections cannot be opened while a draft is dirty, and Cancel restores all original values and returns keyboard focus to the section action. Saving retains the profile view and collapses back to the overview, with the updated server response as the saved state. Failed validation keeps the form editable and opens the relevant section before focusing its first invalid field.

Specific interests are grouped into category disclosures, collapsed initially. Discovery off hides the optional introduction/gender/preferences controls without discarding their saved values. Those values are still preserved in the full profile request. API eligibility, privacy and validation rules are unchanged.

First signup remains a separate simple flow: name, required private adult birthday, area and broad interests. Optional specifics and connection visibility are managed after signup from the profile. Incomplete/legacy profiles still need the required onboarding fields; they do not bypass the adult pilot restriction.

Verification covers server-rendered returning/incomplete/opted-out profiles, translation coverage and type checks. Browser checks verified conditional Save, one section at a time, topic/category disclosures, cancellation, discovery-off field hiding and 320/390/1140px layouts. Browser draft edits were cancelled rather than saved to the real local member account. The existing authenticated profile-save API contract and security checks remain in use.

## Approved social design

The approved interactive concept is integrated into the main app. The design uses a static lavender/peach ambient background, translucent navigation with a measured sliding active indicator, rounded profile cards with pointer-responsive highlights, larger introductions and a compact local-groups strip below discovery. Theme selection stays in Settings. English/Hindi preferences, the existing dark logo treatment and navigation state are preserved.

The chosen brand line is **Your kind of people. Closer.** Signed-in desktop discovery includes that line, a short supporting sentence and the actual selected area. Mobile uses a smaller heading and location chip without the extra introductory copy. Search and Filters remain on one row; all broad interests are directly available on a horizontally scrollable rail. Specific-topic filters remain in the native modal with explicit Apply/Cancel behavior.

Cards contain actual public profile fields and real shared-interest context, with stable initials as the avatar fallback. No sample members, match scores, presence indicators or photos are invented. A dedicated details button opens a native modal that expands from the card, shows optional public gender/full interests, and restores focus when closed. Email and full birthday are never included in that view. Existing relationship status determines Connect, request review/cancellation, Chat and cooldown controls; the UI does not change server authorization.

Local groups load from the selected locality/district and show up to two real groups plus a creation action. Loading, retry and empty states are explicit. Opening a tile selects that exact group; Explore groups transfers the area; Start a group opens the existing creation form. The workspace remains mounted during ordinary tab changes.

Motion uses CSS transitions and a short Web Animations dialog entrance with no new animation dependency. Hover movement is limited to mouse/trackpad users, and system reduced-motion preference suppresses decorative transitions and the dialog entrance. Glass blur is limited to navigation and modal backdrops, with opaque fallbacks. Mobile navigation floats above content with a safe-area offset and reserved footer space.

Verification: frontend build/lint and 48 frontend tests, including relationship action gating, translation coverage and private-field exclusion from profile details. Browser checks cover desktop/mobile light and dark modes, Hindi labels, keyboard Escape/focus restoration, entering the existing private chat from profile details, main navigation and guest sign-in eligibility. Narrow layouts at 320px/390px have no horizontal page overflow. No real connection changes, messages or profile edits were submitted during UI verification.

The review-only prototype is preserved in `docs/design/interactive-design-lab.html`, outside the web public directory. The application renders real API data only. One available matching profile still produces one card; the design does not fabricate results to fill a grid.

Group creation is also available beside the people-results heading and in a top action bar above the Groups workspace. These shortcuts open the existing creation flow with the same eligibility checks. The lower local-group tile remains available for people who are already browsing that section. Browser checks verified both entry points and confirmed the People shortcut is above the fold at 320px without horizontal overflow; no group was submitted during verification.

The placement follow-up keeps the theme unchanged while putting profile identity on one row, the options menu at the top-right, and the primary relationship action in the card footer. Profile names also open details. The discovery location picker now sits alongside search on desktop and immediately above it on mobile, rather than under the account menu. Outer child margins remain inside the painted body background, eliminating cream bands at the page edges. The Development preview banner is restricted to development builds.
