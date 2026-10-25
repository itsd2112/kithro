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

export const interestSchema = z.enum(['Study', 'Fitness', 'Sports', 'Learning', 'Hobbies']);
export type Interest = z.infer<typeof interestSchema>;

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

export const profileInputSchema = z.object({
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
});
export type ProfileInput = z.infer<typeof profileInputSchema>;

export const accountProfileSchema = z.object({
  id: z.uuid(),
  email: z.email(),
  displayName: z.string(),
  locality: z.nullable(z.string()),
  district: z.nullable(z.string()),
  interests: z.array(interestSchema),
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
    z.object({ body: z.string(), mine: z.boolean(), createdAt: z.iso.datetime() }),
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
  createdAt: z.iso.datetime(),
});
export type DirectMessage = z.infer<typeof directMessageSchema>;
export const threadSchema = z.object({
  generation: z.number(),
  messages: z.array(directMessageSchema),
  hasEarlier: z.boolean(),
  latestSequence: z.number(),
});
export type DirectThread = z.infer<typeof threadSchema>;
