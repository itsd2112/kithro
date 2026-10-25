# Kithro: design and brand handoff v1

25 October 2026. Selected brand direction: Option 2, Shared Paths.

## Experience

Kithro brings people together through local groups with a clear purpose. Use the same reusable group screen for study, government-exam preparation, gym partners, sports, learning and hobbies. Places are optional context; the purpose is what connects the members.

Primary navigation: Nearby, My groups and Chats. Main action: Create a group. Group navigation: Conversation and Plans. Use short labels and visible text for important actions in Hindi and English.

The revised preview removes the large promotional feature panels so people reach groups sooner. Discovery shows area, purpose, membership and public group notes. Joining opens the member conversation. Plans use familiar date/time, place and RSVP fields. Private conversations follow an accepted connection request.

## Brand

- Product name: Kithro. Pronunciation: KITH-ro / किथ-रो.
- Selected mark: the segmented geometric K with curved negative-space paths.
- Main logo: `kithro-selected-logo/kithro-full-logo.png`.
- Standalone symbol: `kithro-selected-logo/kithro-symbol.png`.
- Social/app icon source: `kithro-selected-logo/kithro-profile-icon.png`.
- Earlier concepts remain archived and are not active brand directions.

The approved visual concept is retained in the prototype. The supplied logos are generated PNGs, not editable vector artwork. Fine raster color/edge variation remains; these files must not be described as mathematically flat SVG/EPS masters. A vector master matched to the selected concept remains necessary for arbitrary scaling and large-format print. A cleanup study was generated but was not substituted for the selected logo because it did not improve consistency sufficiently.

Logo-generation mode: built-in image generation. Source prompts are in `kithro-logo-options/prompts.md` and `kithro-selected-logo-prompts.md`.

## Color targets

| Token | Light | Dark | Usage |
| --- | --- | --- | --- |
| Brand | #B34629 | #F5AD91 | Primary action, active detail, brand accent |
| Ink | #242B2C | #F0EFE9 | Main text |
| Background | #FAF8F5 | #191B1C | Main product surface |
| Panel | #FFFFFF | #232627 | Fields, dialogs and conversation cards |
| Secondary text | #626B69 | #BCC4C1 | Helpful supporting information |
| Divider | #E3E5DF | #3B4240 | Quiet separation |

White on the light-mode rust target is approximately 5.5:1 contrast; dark surfaces use the lighter brand token with dark button text. Verify final states again when converting to production CSS. Do not use rust for long body paragraphs or every container border. Small-screen text and labels should remain readable without zooming.

Use the full logo on a simple light background. Use the white symbol on rust for social profiles. The preview displays a white monochrome lockup in dark appearance. Keep at least one stem-width of clear space around the mark; do not stretch, rotate, add shadows or recreate it with a font k. Leave enough profile-image padding for a circular crop. Below approximately 120 CSS pixels for a horizontal lockup, prefer the symbol and a separate accessible text label. Check the mark at 24/32/48px before exporting production favicons.

## Reusable components

| Component | Design rule |
| --- | --- |
| App header | Selected logo, desktop navigation or compact mobile create action |
| Area selector | Broad village/town context, clear selected value, no required GPS |
| Search | One labeled field; locality search and group search are separate jobs |
| Interest filters | Wrapping text buttons; selected state uses contrast and semantics |
| Group card | Cover/poster, area, name, purpose, public notes, member count and clear action |
| Group header | Interest, name, broad area and member count |
| Conversation | Member content, simple composer, send status and recovery in production |
| Plan | Title, date/time, public venue/online, attendance and reversible RSVP |
| Request | Context, requester identity, Accept and Decline |
| Dialog | Opaque surface, labeled heading, focus containment, Escape and focus restoration |
| Empty state | Explain the absence and offer a relevant next action |

Use a 4px spacing scale, 8–12px control/panel corners, 44px minimum principal touch targets and 16px editable-field text on phones. Use a system sans-serif stack for utility text, with a restrained editorial serif only in discovery/onboarding headlines. Body copy generally stays at 14–16px; secondary labels at 12–13px. Avoid thin type and tiny decorative labels.

The desktop discovery grid becomes two columns and then compact image-and-text rows on smaller screens. Navigation stays familiar across screen sizes. Essential actions do not depend on hover. Preserve keyboard focus outlines and honor reduced-motion preferences.

## Prototype coverage

- Nearby discovery, search and category filtering.
- Dynamic sample-area selector: Dhampur, Sherkot, Bijnor, Meerut and Moradabad; no fabricated groups in an empty area.
- My groups and group join preview.
- Group conversation and member connection request preview.
- Plans, sample plan RSVP and new-plan form.
- Connection acceptance and local private-chat interaction.
- Group creation.
- First-visit area/interests screen.
- Two-step phone/OTP design preview, with no SMS, data persistence or real account creation.
- Hindi/English and light/dark appearance.

## Prototype limits and production work

All people, counts, groups, conversations and activity examples are fictional. The preview uses session-local behavior; it has no backend, real authentication, SMS, reliable message delivery, storage or effective moderation. The demo OTP 123456 is not a production implementation. Account settings, guardian/age-aware flows, moderator/admin screens, network/send/error states and full notification behavior still need production implementation and detailed screen review.

The visual model does not establish all-age eligibility rules. Build the age/guardian and private-contact controls described in `kithro-tech-plan.md` before enabling unrestricted signup. No age restriction has been approved as a substitute for that work.

Stock photos are illustrative, not actual local members or venues; credits are linked in the preview. Replace them with licensed or consented content for launch. Do not publish fake counts or imply venue partnerships.

The HTML is a conversation preview, not production application source. Implementation should recreate the components in the planned web stack, use optimized static image assets rather than inline base64 and replace demo state with tested database-backed flows.

## Verification

Browser checks covered discovery filtering, join, group-message preview, accepted private chat, group creation, onboarding and language switching. Additional checks covered plans/RSVP, future-date plan creation, locality-specific empty states, simulated OTP and desktop/mobile modes at 320, 390, 736 and 1024px. No JavaScript errors or root horizontal overflow were reported. Light/dark and group/mobile screenshots were visually inspected. These checks validate the prototype, not backend permissions or production accessibility certification.
