# Regional coverage: NCR and Western Uttar Pradesh

Aaspaas now targets **NCR and Western UP**. Bijnor, Dhampur and villages remain part of that audience; signup is not restricted to the original three suggested districts.

## Simple location flow

- Profile and group creation use the same curated location catalog. District/city suggestions are grouped into NCR and Western UP, followed by the existing custom district option. The Delhi option denotes the city/NCT rather than pretending it is an individual Delhi district.
- Town/village choices depend on the selected district/city. An unlisted village or area can still be typed in English or Hindi. Suggestions do not impose an API allowlist or claim to cover every settlement.
- People and Groups use a shared area selector. Signed-in users start with their own locality/district. Guests browsing groups start with All areas, rather than silently defaulting to Dhampur.
- Users can choose another suggested city/town or expand to all of their home district. Every town selection carries its own district: a Bijnor user selecting Noida queries `Noida` and `Gautam Buddha Nagar`, not `Noida` and `Bijnor`.
- All areas deliberately removes locality/district filters. This is not a server-side regional geofence. Existing custom profiles/groups outside the suggestions remain usable.
- Selecting a city is not a GPS radius search; do not show invented distances or imply location verification. Stored canonical names remain English while labels are translated.

## Sources and scope

The [NCR Planning Board's constituent-area reference](https://ncrpb.nic.in/ncrconstituent.html) and [June 2026 official Board update](https://www.pib.gov.in/PressReleasePage.aspx?PRID=2273814&lang=1&reg=3) were consulted for the NCR context. The UI catalog is a curated set of location suggestions, not an exhaustive or legally authoritative district/boundary registry. Administrative splits, spelling variants and unlisted places can use custom entry until the catalog is updated.

## Implementation

- `apps/web/src/data/locations.ts`: reusable catalog, canonical area values and locality/district filter resolution.
- `AreaSelector`: shared People/Groups selector, home district expansion and regional suggestions.
- `LocationFields`: shared profile/group form choices with custom-entry fallback.
- Hindi labels cover every suggested town and district/city.

No new paid service, GPS permission, database migration or forced rewrite of existing profiles is needed. Existing API district/locality filters are reused.

## Verification

Frontend tests cover original-town preservation, NCR choices, Hindi labels, distinct districts, home/guest defaults, custom places and cross-district filter resolution. Browser verification exercises profile saves and real People/Groups API responses with isolated accounts, plus mobile-width layout. This does not validate every administrative boundary or supply a GPS matching service.

## Location UI refinement

People/Groups area controls and profile/group district controls now share a searchable picker. It supports English and Hindi search regardless of the interface language, regional tabs, selected-state indicators, district-wide choices and My area/My district/All areas shortcuts. The form picker keeps an explicit manual-entry action for unlisted districts. Stored location values and server filtering stay unchanged.

The picker is a centered dialog on desktop and a bottom sheet on small screens. Arrow keys/Enter select results, Escape closes it in one step, and focus returns to the opener. Closing the district picker inside Create group leaves the parent form open. The results list scrolls independently, and compact-height styling leaves room for a mobile keyboard.

Browser checks covered Hindi input in the English interface, keyboard selection, manual-entry fallback without submitting profile edits, nested group dialogs, 320/390/1140px layouts, short-height layouts and light/dark appearance. The original theme preference and default viewport were restored after checks.
