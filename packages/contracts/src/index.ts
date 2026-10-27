import * as z from 'zod/mini';

export const healthResponseSchema = z.object({
  status: z.literal('ok'),
  service: z.literal('aaspaas-api'),
  version: z.string(),
  timestamp: z.iso.datetime(),
});

export type HealthResponse = z.infer<typeof healthResponseSchema>;

export const readinessResponseSchema = z.discriminatedUnion('status', [
  z.object({ status: z.literal('ready'), database: z.literal('connected') }),
  z.object({ status: z.literal('unavailable'), database: z.literal('unavailable') }),
]);

export type ReadinessResponse = z.infer<typeof readinessResponseSchema>;

export const interestSchema = z.enum([
  'Study',
  'Fitness',
  'Sports',
  'Learning',
  'Hobbies',
  'Beauty & grooming',
  'Weddings & celebrations',
]);
export type Interest = z.infer<typeof interestSchema>;

// Stable IDs are stored; labels can evolve without rewriting saved profiles.
export const specificInterestCatalog = [
  { id: 'ssc', label: 'SSC preparation', labelHi: 'SSC की तैयारी', category: 'Study' },
  { id: 'banking', label: 'Banking exams', labelHi: 'बैंकिंग की परीक्षाएँ', category: 'Study' },
  { id: 'upsc', label: 'UPSC preparation', labelHi: 'UPSC की तैयारी', category: 'Study' },
  { id: 'school-college', label: 'School & college', labelHi: 'स्कूल और कॉलेज', category: 'Study' },
  { id: 'gym', label: 'Gym', labelHi: 'जिम', category: 'Fitness' },
  { id: 'running', label: 'Running', labelHi: 'दौड़ना', category: 'Fitness' },
  { id: 'walking', label: 'Walking', labelHi: 'टहलना', category: 'Fitness' },
  { id: 'yoga', label: 'Yoga', labelHi: 'योग', category: 'Fitness' },
  { id: 'cricket', label: 'Cricket', labelHi: 'क्रिकेट', category: 'Sports' },
  { id: 'badminton', label: 'Badminton', labelHi: 'बैडमिंटन', category: 'Sports' },
  { id: 'football', label: 'Football', labelHi: 'फ़ुटबॉल', category: 'Sports' },
  { id: 'spoken-english', label: 'Spoken English', labelHi: 'English बोलना', category: 'Learning' },
  { id: 'coding', label: 'Coding', labelHi: 'कोडिंग', category: 'Learning' },
  { id: 'music', label: 'Music', labelHi: 'संगीत', category: 'Learning' },
  { id: 'reading', label: 'Reading', labelHi: 'पढ़ना', category: 'Hobbies' },
  { id: 'art', label: 'Art & drawing', labelHi: 'कला और चित्रकारी', category: 'Hobbies' },
  { id: 'gardening', label: 'Gardening', labelHi: 'बागवानी', category: 'Hobbies' },
  { id: 'photography', label: 'Photography', labelHi: 'फ़ोटोग्राफ़ी', category: 'Hobbies' },
  { id: 'makeup', label: 'Makeup', labelHi: 'मेकअप', category: 'Beauty & grooming' },
  { id: 'mehendi', label: 'Mehendi', labelHi: 'मेहंदी', category: 'Beauty & grooming' },
  {
    id: 'hairstyling',
    label: 'Hairstyling',
    labelHi: 'हेयर स्टाइलिंग',
    category: 'Beauty & grooming',
  },
  {
    id: 'salon-care',
    label: 'Salon & beauty care',
    labelHi: 'पार्लर और ब्यूटी केयर',
    category: 'Beauty & grooming',
  },
  {
    id: 'wedding-planning',
    label: 'Wedding planning',
    labelHi: 'शादी की तैयारी',
    category: 'Weddings & celebrations',
  },
  {
    id: 'wedding-photography',
    label: 'Wedding photography',
    labelHi: 'शादी की फ़ोटोग्राफ़ी',
    category: 'Weddings & celebrations',
  },
  {
    id: 'event-decoration',
    label: 'Event decoration',
    labelHi: 'समारोह की सजावट',
    category: 'Weddings & celebrations',
  },
  {
    id: 'dance-practice',
    label: 'Wedding dance practice',
    labelHi: 'शादी के डांस की प्रैक्टिस',
    category: 'Weddings & celebrations',
  },
] as const satisfies readonly { id: string; label: string; labelHi: string; category: Interest }[];
export type SpecificInterest = (typeof specificInterestCatalog)[number]['id'];
export const specificInterestSchema = z.enum(specificInterestCatalog.map((item) => item.id));
export const maxSpecificInterests = 10;
const specificInterestsSchema = z.array(specificInterestSchema).check(
  z.maxLength(maxSpecificInterests),
  z.refine((items) => new Set(items).size === items.length),
);
export function specificInterestLabel(id: SpecificInterest): string {
  return specificInterestCatalog.find((item) => item.id === id)!.label;
}
export function specificInterestsForCategories(
  selected: readonly string[],
  categories: readonly Interest[],
): SpecificInterest[] {
  return specificInterestCatalog
    .filter((item) => selected.includes(item.id) && categories.includes(item.category))
    .map((item) => item.id);
}

export const genderSchema = z.enum(['female', 'male', 'non_binary', 'prefer_not_to_say']);
export type Gender = z.infer<typeof genderSchema>;
export const connectionPreferenceSchema = z.enum(['any', 'female', 'male', 'non_binary']);
export type ConnectionPreference = z.infer<typeof connectionPreferenceSchema>;

// Use one calendar for the Indian launch audience, independent of the server/browser timezone.
export function indiaCalendarDate(now = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const part = (type: string) => parts.find((value) => value.type === type)?.value ?? '';
  return `${part('year')}-${part('month')}-${part('day')}`;
}

export function ageInYears(birthDate: string | null | undefined, now = new Date()): number | null {
  if (!birthDate || !/^\d{4}-\d{2}-\d{2}$/.test(birthDate)) return null;
  const parsed = new Date(`${birthDate}T00:00:00Z`);
  if (!Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== birthDate)
    return null;
  const today = indiaCalendarDate(now);
  if (birthDate > today) return null;
  const age =
    Number(today.slice(0, 4)) -
    Number(birthDate.slice(0, 4)) -
    (today.slice(5) < birthDate.slice(5) ? 1 : 0);
  return age >= 0 && age <= 130 ? age : null;
}

export const birthDateSchema = z.iso
  .date()
  .check(
    z.refine(
      (value) => ageInYears(value) !== null,
      'Enter a valid date of birth in the past (up to 130 years ago).',
    ),
  );

export const profileInputSchema = z
  .object({
    specificInterests: z.optional(specificInterestsSchema),
    birthDate: z.optional(z.nullable(birthDateSchema)),
    gender: z.optional(z.nullable(genderSchema)),
    connectionPreference: z.optional(z.nullable(connectionPreferenceSchema)),
    discoverable: z.optional(z.boolean()),
    connectionPurpose: z.optional(
      z.string().check(z.trim(), z.maxLength(160), z.regex(/^[^\p{Cc}<>]*$/u)),
    ),
    displayName: z
      .string()
      .check(z.trim(), z.minLength(2), z.maxLength(80), z.regex(/^[^\p{Cc}<>]+$/u)),
    locality: z
      .string()
      .check(z.trim(), z.minLength(2), z.maxLength(100), z.regex(/^[^\p{Cc}<>]+$/u)),
    district: z
      .string()
      .check(z.trim(), z.minLength(2), z.maxLength(100), z.regex(/^[^\p{Cc}<>]+$/u)),
    interests: z.array(interestSchema).check(
      z.minLength(1),
      z.maxLength(5),
      z.refine((items) => new Set(items).size === items.length),
    ),
  })
  .check(
    z.refine(
      (input) =>
        input.specificInterests === undefined ||
        specificInterestsForCategories(input.specificInterests, input.interests).length ===
          input.specificInterests.length,
      {
        path: ['specificInterests'],
        message: 'Choose specific interests from your selected categories.',
      },
    ),
  );
export const pilotProfileInputSchema = profileInputSchema.check(
  z.refine((input) => (ageInYears(input.birthDate) ?? -1) >= 18, {
    path: ['birthDate'],
    message: 'Aaspaas is currently for people aged 18 or older. Enter your date of birth.',
  }),
);
export type ProfileInput = z.infer<typeof profileInputSchema>;

export const accountProfileSchema = z.object({
  id: z.uuid(),
  email: z.email(),
  displayName: z.string(),
  locality: z.nullable(z.string()),
  district: z.nullable(z.string()),
  interests: z.array(interestSchema),
  specificInterests: specificInterestsSchema,
  onboarded: z.boolean(),
  birthDate: z.nullable(z.iso.date()),
  age: z.nullable(z.number().check(z.int(), z.minimum(0), z.maximum(130))),
  gender: z.nullable(genderSchema),
  connectionPreference: z.nullable(connectionPreferenceSchema),
  discoverable: z.boolean(),
  connectionPurpose: z.string(),
});
export type AccountProfile = z.infer<typeof accountProfileSchema>;
export const sessionResponseSchema = z.object({
  googleConfigured: z.boolean(),
  user: z.nullable(accountProfileSchema),
  csrfToken: z.nullable(z.string()),
});
export type SessionResponse = z.infer<typeof sessionResponseSchema>;

const groupLabelSchema = z
  .string()
  .check(z.trim(), z.minLength(2), z.maxLength(100), z.regex(/^[^\p{Cc}<>]+$/u));
export const createGroupInputSchema = z.object({
  requestId: z.uuid(),
  name: z.string().check(z.trim(), z.minLength(3), z.maxLength(80), z.regex(/^[^\p{Cc}<>]+$/u)),
  description: z.string().check(
    z.trim(),
    z.minLength(10),
    z.maxLength(300),
    z.refine((text) => !/[\p{Cc}<>]/u.test(text.replace(/\r?\n/g, ''))),
  ),
  interest: interestSchema,
  locality: groupLabelSchema,
  district: groupLabelSchema,
});
export type CreateGroupInput = z.infer<typeof createGroupInputSchema>;
export const groupSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  description: z.string(),
  interest: interestSchema,
  locality: z.string(),
  district: z.string(),
  members: z.number().check(z.int(), z.minimum(1)),
  membership: z.nullable(z.enum(['owner', 'member'])),
  createdAt: z.iso.datetime(),
});
export type CommunityGroup = z.infer<typeof groupSchema>;
export const groupListSchema = z.object({
  groups: z.array(groupSchema),
  nextCursor: z.nullable(z.string()),
});
export type GroupList = z.infer<typeof groupListSchema>;

export const personSchema = z.object({
  id: z.uuid(),
  displayName: z.string(),
  locality: z.string(),
  district: z.string(),
  age: z.number().check(z.int(), z.minimum(18)),
  gender: z.nullable(genderSchema),
  interests: z.array(interestSchema),
  sharedInterests: z.array(interestSchema),
  specificInterests: specificInterestsSchema,
  sharedSpecificInterests: specificInterestsSchema,
  purpose: z.string(),
  connectionId: z.nullable(z.uuid()),
  status: z.enum(['none', 'incoming', 'outgoing', 'accepted', 'cooldown']),
});
export type Person = z.infer<typeof personSchema>;
export const peopleListSchema = z.object({
  people: z.array(personSchema),
  nextCursor: z.nullable(z.string()),
});
export type PeopleList = z.infer<typeof peopleListSchema>;
export const connectionSectionSchema = z.enum(['chats', 'connected', 'incoming', 'outgoing']);
export type ConnectionSection = z.infer<typeof connectionSectionSchema>;
export const connectionEntrySchema = z.extend(personSchema, {
  updatedAt: z.iso.datetime(),
  lastMessage: z.nullable(
    z.object({
      body: z.string(),
      mine: z.boolean(),
      removed: z.optional(z.boolean()),
      createdAt: z.iso.datetime(),
    }),
  ),
});
export type ConnectionEntry = z.infer<typeof connectionEntrySchema>;
export const connectionPageSchema = z.object({
  section: connectionSectionSchema,
  items: z.array(connectionEntrySchema),
  nextCursor: z.nullable(z.string()),
  counts: z.object({
    chats: z.number(),
    connected: z.number(),
    incoming: z.number(),
    outgoing: z.number(),
  }),
});
export type ConnectionPage = z.infer<typeof connectionPageSchema>;
export const blockedPeopleSchema = z.array(z.object({ id: z.uuid(), displayName: z.string() }));
export const sendMessageSchema = z.object({
  clientMessageId: z.uuid(),
  generation: z.number().check(z.int(), z.minimum(1)),
  body: z.string().check(
    z.trim(),
    z.minLength(1),
    z.maxLength(2000),
    z.refine((value) => !/[\p{Cc}]/u.test(value.replace(/[\r\n\t]/g, ''))),
  ),
});
export const directMessageSchema = z.object({
  id: z.uuid(),
  sequence: z.number().check(z.int(), z.minimum(1)),
  body: z.string(),
  mine: z.boolean(),
  removed: z.optional(z.boolean()),
  createdAt: z.iso.datetime(),
});
export type DirectMessage = z.infer<typeof directMessageSchema>;
export const threadSchema = z.object({
  revision: z.optional(z.number()),
  generation: z.number(),
  messages: z.array(directMessageSchema),
  hasEarlier: z.boolean(),
  latestSequence: z.number(),
});
export type DirectThread = z.infer<typeof threadSchema>;

export const sendGroupMessageSchema = z.object({
  clientMessageId: z.uuid(),
  body: sendMessageSchema.shape.body,
});
export const groupMessageSchema = z.object({
  ...directMessageSchema.shape,
  senderId: z.uuid(),
  senderName: z.string(),
});
export type GroupMessage = z.infer<typeof groupMessageSchema>;
export const groupThreadSchema = z.object({
  revision: z.optional(z.number()),
  messages: z.array(groupMessageSchema),
  hasEarlier: z.boolean(),
  latestSequence: z.number(),
});

export const reportTypes = ['person', 'group', 'direct_message', 'group_message'] as const;
export const reportReasons = [
  'spam',
  'harassment',
  'inappropriate',
  'fake_profile',
  'unsafe',
  'other',
] as const;
export const reportInputSchema = z.object({
  requestId: z.uuid(),
  type: z.enum(reportTypes),
  targetId: z.uuid(),
  reason: z.enum(reportReasons),
  details: z.string().check(
    z.trim(),
    z.maxLength(1000),
    z.refine((v) => !/[\p{Cc}]/u.test(v.replace(/[\r\n\t]/g, ''))),
  ),
});
export type ReportInput = z.infer<typeof reportInputSchema>;
export const moderationActions = [
  'dismiss',
  'hide_message',
  'restore_message',
  'close_group',
  'reopen_group',
  'suspend_account',
  'restore_account',
] as const;
export const reviewInputSchema = z.object({
  action: z.enum(moderationActions),
  note: z.string().check(z.trim(), z.minLength(5), z.maxLength(1000)),
});
export type ModerationAction = (typeof moderationActions)[number];
export const moderationReportSchema = z.object({
  id: z.uuid(),
  type: z.enum(reportTypes),
  targetId: z.uuid(),
  reason: z.enum(reportReasons),
  details: z.string(),
  status: z.enum(['open', 'resolved', 'dismissed']),
  createdAt: z.iso.datetime(),
  evidence: z.object({ label: z.string(), body: z.optional(z.string()) }),
  actions: z.array(z.enum(moderationActions)),
  history: z.array(z.object({ action: z.string(), note: z.string(), createdAt: z.iso.datetime() })),
});
export type ModerationReport = z.infer<typeof moderationReportSchema>;
export const moderationPageSchema = z.object({
  reports: z.array(moderationReportSchema),
  nextCursor: z.nullable(z.string()),
});

export const deletionPreviewSchema = z.object({
  ownedGroups: z.number().check(z.int(), z.minimum(0)),
  joinedGroups: z.number().check(z.int(), z.minimum(0)),
  groupMessages: z.number().check(z.int(), z.minimum(0)),
  connections: z.number().check(z.int(), z.minimum(0)),
  otherMembersAffected: z.number().check(z.int(), z.minimum(0)),
  expiresAt: z.iso.datetime(),
  token: z.string(),
});
export type DeletionPreview = z.infer<typeof deletionPreviewSchema>;
