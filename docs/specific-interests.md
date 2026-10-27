# Specific interests

Signup asks for broad categories. In the profile’s Interests editor, members can optionally add up to ten specific choices through collapsed category disclosures. There is no compulsory extra signup step and no automatic selection. Removing a category also removes its specific choices; selecting it again does not restore them.

## Shared catalog

`packages/contracts/src/index.ts` owns the IDs, labels, parent categories and validation.

| Category                | Choices                                                                         |
| ----------------------- | ------------------------------------------------------------------------------- |
| Study                   | SSC preparation, Banking exams, UPSC preparation, School & college              |
| Fitness                 | Gym, Running, Walking, Yoga                                                     |
| Sports                  | Cricket, Badminton, Football                                                    |
| Learning                | Spoken English, Coding, Music                                                   |
| Hobbies                 | Reading, Art & drawing, Gardening, Photography                                  |
| Beauty & grooming       | Makeup, Mehendi, Hairstyling, Salon & beauty care                               |
| Weddings & celebrations | Wedding planning, Wedding photography, Event decoration, Wedding dance practice |

These twenty-six options are a small reusable starting catalog. Arbitrary free-text topics and group topics are not implemented.

## Persistence and compatibility

Migration `0007_profile_specific_interests.sql` adds `profiles.specific_interests` as a non-null text array defaulting to empty, plus a GIN index for topic filtering. Existing accounts retain their categories with no guessed specific choices. Apply it with `npm run db:migrate` before running the updated API.

Profile writes reject unknown IDs, duplicates, more than ten selections and explicitly submitted choices outside their parent categories. Older callers may omit the new field: the server retains existing valid choices and prunes choices whose category was removed. An explicit empty array clears them. Profile row locking keeps these updates atomic.

## Discovery and connections

Eligible discovery results must still share a broad category. They sort by the number of specific interests shared with the viewer, descending, then account UUID ascending. Broad-category matches with zero shared specific choices remain available. This avoids hiding existing users or making an optional field compulsory.

The specific-interest dropdown filters using `topic`; selecting a category narrows its available options. Incompatible category/topic combinations return 400. Search recognizes catalog labels as well as existing name and purpose fields. Connection search also recognizes these labels across the whole selected section, including unloaded pages. Cards, connection rows and chat headers display shared specific labels when available.

Discovery uses twenty-result keyset pages. Opaque cursors contain the previous score and UUID and bind the viewer profile criteria and filters through a fingerprint. Changing those criteria requires a fresh query; incompatible cursors return 400. Old UUID-only discovery cursors are no longer accepted. Refresh restarts discovery. As with existing connection pagination, these are live results rather than a frozen snapshot.

Public person DTOs add selected `specificInterests` and viewer-relative `sharedSpecificInterests`. No birthday, email or private gender preference is exposed. Existing adult opt-in discovery, bilateral preferences, blocking, request acceptance and private-chat authorization remain in force. Groups and signup eligibility are unchanged. This feature uses the existing API and PostgreSQL database, with no extra service.

## Verification

`npm run check` covers contracts/profile validation and the existing frontend/API suite. `npm run people:smoke` uses isolated PostgreSQL fixtures to verify ranking across score boundaries, pagination without duplicates, topic and human-label search, legacy profile updates, cursor isolation, opt-out/age/preferences/block filters and full-list connection search.

Browser verification covers optional selections, category pruning, the ten-choice limit, saving/reloading, ranked discovery, common labels, topic/category/search filters, request/accept/chat and 320–1140px light/dark layouts. Screenshots under `design/screens/aaspaas-specific-interests-*` show temporary QA accounts removed after testing.

## Beauty and wedding communities

Beauty & grooming and Weddings & celebrations are available for profile interests, people discovery, group creation and group filters. Existing group membership and text chat are reused. Weddings means planning and celebrations; it does not introduce matchmaking, biodata, booking or payment features. Migration `0011_beauty_wedding_interests.sql` extends the group category enum; apply it before creating groups with these categories.
