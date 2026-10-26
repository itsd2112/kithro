# Launch decisions and gaps

Decision date: 26 October 2026.

## Confirmed

- Launch an **18+ pilot** first.
- The owner will operate Aaspaas personally; exact public operator name remains to be confirmed.
- Public support/privacy email: **aaspaas.hello@gmail.com**, display name **Aaspaas Support** (confirmed 27 October 2026).
- Consider younger users later, with a separately designed consent, privacy and safety model.
- Keep shared interests and local community connections as the main product purpose.
- Keep English/Hindi interface choice and private handling of full birthdays and email.

## Not yet confirmed

| Item                         | Needed before public launch                                                                                  |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------ |
| Operator identity            | The actual responsible individual/business and required business/grievance contact details.                  |
| Public domain                | The real website and OAuth production URLs.                                                                  |
| Grievance process            | Named responsible contact, applicable response timelines, escalation and operations capacity.                |
| Data processors and location | Hosting/database/monitoring/backup providers, their locations and contracts.                                 |
| Retention and legal holds    | Map current IT Rules, phased DPDP requirements, preservation orders and deletion rights to each record type. |

## Implemented locally for the adult pilot

- An unchecked 18+ confirmation precedes the Google button in the app.
- The profile API requires a valid birthday showing age 18+, calculated on the India calendar. Full birthdays remain private; gender and people-discovery opt-in remain optional.
- Shared server access checks deny missing-age/under-18 accounts group participation, chat, connections, reporting and moderation. Legacy accounts return to onboarding. Public group metadata remains browsable; Settings, logout and deletion remain accessible.
- Birthday removal/underage updates are rejected by the public profile API. Omitting an existing adult birthday preserves it.
- Age is self-declared. No identity verification or parental consent system is implemented. The sign-in checkbox is a UI acknowledgment, not a durable policy acceptance record or protection against direct OAuth calls. Google authentication alone can create an incomplete account but cannot grant participation.
- English/Hindi participation copy and relevant tests reflect the pilot restriction.

## Still needed before public launch

1. Assess the appropriate age-assurance method for the service and decide how ineligible existing users should be handled operationally. Do not describe self-declaration as verified age.
2. Publish final Privacy/Terms/Guidelines pages only after operator/contact and policy content are confirmed; link them from sign-in and Settings and design any required notice/acceptance records.
3. Resolve retention before public deletion promises: today's account hard-delete and 90-day report cleanup are technical defaults, not a verified statutory retention schedule. Separate public removal/access revocation from any restricted preservation legally required, with access controls, expiry and deletion/restore testing.
4. Configure backup expiry and a restore process that respects completed deletion requests and legal holds.

## Later younger-user release

Revisit age assurance, verifiable parent/guardian consent where required, parent rights/withdrawal, child-specific defaults, shared-group exposure, messaging/contact boundaries, reporting escalation and advertising/analytics restrictions. Do not assume that a study group exemption applies to a general local social app.

Local implementation does not establish a deployed public service or legal compliance.
