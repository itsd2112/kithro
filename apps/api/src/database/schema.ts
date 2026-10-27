import { sql } from 'drizzle-orm';
import {
  type AnyPgColumn,
  index,
  jsonb,
  boolean,
  integer,
  check,
  primaryKey,
  date,
  uniqueIndex,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';

export const localityType = pgEnum('locality_type', ['district', 'city', 'town', 'village']);

export const localities = pgTable(
  'localities',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    name: text('name').notNull(),
    nameHi: text('name_hi'),
    type: localityType('type').notNull(),
    parentId: uuid('parent_id').references((): AnyPgColumn => localities.id),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('localities_parent_idx').on(table.parentId)],
);

export const accounts = pgTable(
  'accounts',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    googleSubject: text('google_subject').notNull(),
    email: text('email').notNull(),
    suspendedAt: timestamp('suspended_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [uniqueIndex('accounts_google_subject_idx').on(table.googleSubject)],
);

export const profileGender = pgEnum('profile_gender', [
  'female',
  'male',
  'non_binary',
  'prefer_not_to_say',
]);

export const connectionPreference = pgEnum('connection_preference', [
  'any',
  'female',
  'male',
  'non_binary',
]);

export const profiles = pgTable(
  'profiles',
  {
    accountId: uuid('account_id')
      .primaryKey()
      .references(() => accounts.id, { onDelete: 'cascade' }),
    displayName: text('display_name').notNull(),
    birthDate: date('birth_date', { mode: 'string' }),
    gender: profileGender('gender'),
    connectionPreference: connectionPreference('connection_preference'),
    discoverable: boolean('discoverable').default(false).notNull(),
    connectionPurpose: text('connection_purpose').default('').notNull(),
    locality: text('locality'),
    district: text('district'),
    interests: text('interests').array().default([]).notNull(),
    specificInterests: text('specific_interests').array().default([]).notNull(),
    onboardedAt: timestamp('onboarded_at', { withTimezone: true }),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('profiles_specific_interests_idx').using('gin', table.specificInterests)],
);

export const sessions = pgTable(
  'sessions',
  {
    tokenHash: text('token_hash').primaryKey(),
    accountId: uuid('account_id')
      .notNull()
      .references(() => accounts.id, { onDelete: 'cascade' }),
    csrfToken: text('csrf_token').notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('sessions_expiry_idx').on(table.expiresAt),
    index('sessions_account_idx').on(table.accountId),
  ],
);

export const oauthTransactions = pgTable(
  'oauth_transactions',
  {
    stateHash: text('state_hash').primaryKey(),
    browserHash: text('browser_hash').notNull(),
    nonce: text('nonce').notNull(),
    codeVerifier: text('code_verifier').notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  },
  (table) => [index('oauth_transactions_expiry_idx').on(table.expiresAt)],
);

export const groupInterest = pgEnum('group_interest', [
  'Study',
  'Fitness',
  'Sports',
  'Learning',
  'Hobbies',
  'Beauty & grooming',
  'Weddings & celebrations',
]);
export const groups = pgTable(
  'groups',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    ownerId: uuid('owner_id')
      .notNull()
      .references(() => accounts.id, { onDelete: 'restrict' }),
    requestId: uuid('request_id').notNull(),
    closedAt: timestamp('closed_at', { withTimezone: true }),
    latestSequence: integer('latest_sequence').default(0).notNull(),
    chatRevision: integer('chat_revision').default(0).notNull(),
    name: text('name').notNull(),
    description: text('description').notNull(),
    interest: groupInterest('interest').notNull(),
    locality: text('locality').notNull(),
    district: text('district').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true, precision: 3 }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('groups_owner_request_idx').on(table.ownerId, table.requestId),
    index('groups_created_idx').on(table.createdAt, table.id),
    index('groups_owner_idx').on(table.ownerId),
  ],
);
export const groupMemberships = pgTable(
  'group_memberships',
  {
    groupId: uuid('group_id')
      .notNull()
      .references(() => groups.id, { onDelete: 'cascade' }),
    accountId: uuid('account_id')
      .notNull()
      .references(() => accounts.id, { onDelete: 'cascade' }),
    joinedAt: timestamp('joined_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.groupId, table.accountId] }),
    index('group_memberships_account_idx').on(table.accountId),
  ],
);

export const relationState = pgEnum('relation_state', [
  'none',
  'pending',
  'accepted',
  'declined',
  'cancelled',
  'removed',
]);
export const connections = pgTable(
  'connections',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    accountA: uuid('account_a')
      .notNull()
      .references(() => accounts.id, { onDelete: 'cascade' }),
    accountB: uuid('account_b')
      .notNull()
      .references(() => accounts.id, { onDelete: 'cascade' }),
    requesterId: uuid('requester_id').references(() => accounts.id, { onDelete: 'set null' }),
    state: relationState('state').default('none').notNull(),
    blockedA: boolean('blocked_a').default(false).notNull(),
    blockedB: boolean('blocked_b').default(false).notNull(),
    generation: integer('generation').default(0).notNull(),
    latestSequence: integer('latest_sequence').default(0).notNull(),
    chatRevision: integer('chat_revision').default(0).notNull(),
    requestedAt: timestamp('requested_at', { withTimezone: true, precision: 3 }),
    updatedAt: timestamp('updated_at', { withTimezone: true, precision: 3 }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('connections_pair_idx').on(table.accountA, table.accountB),
    index('connections_b_idx').on(table.accountB),
    index('connections_a_activity_idx').on(table.accountA, table.updatedAt.desc(), table.id.desc()),
    index('connections_b_activity_idx').on(table.accountB, table.updatedAt.desc(), table.id.desc()),
    index('connections_requester_idx').on(table.requesterId, table.requestedAt),
    check('connections_canonical_pair', sql`${table.accountA} < ${table.accountB}`),
    check(
      'connections_requester_party',
      sql`${table.requesterId} IS NULL OR ${table.requesterId} IN (${table.accountA},${table.accountB})`,
    ),
  ],
);
export const directMessages = pgTable(
  'direct_messages',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    connectionId: uuid('connection_id')
      .notNull()
      .references(() => connections.id, { onDelete: 'cascade' }),
    generation: integer('generation').notNull(),
    sequence: integer('sequence').notNull(),
    senderId: uuid('sender_id')
      .notNull()
      .references(() => accounts.id, { onDelete: 'cascade' }),
    clientMessageId: uuid('client_message_id').notNull(),
    body: text('body').notNull(),
    hiddenAt: timestamp('hidden_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true, precision: 3 }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('direct_messages_seq_idx').on(table.connectionId, table.generation, table.sequence),
    uniqueIndex('direct_messages_client_idx').on(
      table.connectionId,
      table.generation,
      table.senderId,
      table.clientMessageId,
    ),
    index('direct_messages_sender_idx').on(table.senderId, table.createdAt),
  ],
);

export const groupMessages = pgTable(
  'group_messages',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    groupId: uuid('group_id')
      .notNull()
      .references(() => groups.id, { onDelete: 'cascade' }),
    sequence: integer('sequence').notNull(),
    senderId: uuid('sender_id')
      .notNull()
      .references(() => accounts.id, { onDelete: 'cascade' }),
    clientMessageId: uuid('client_message_id').notNull(),
    body: text('body').notNull(),
    hiddenAt: timestamp('hidden_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true, precision: 3 }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('group_messages_seq_idx').on(table.groupId, table.sequence),
    uniqueIndex('group_messages_client_idx').on(
      table.groupId,
      table.senderId,
      table.clientMessageId,
    ),
    index('group_messages_sender_idx').on(table.senderId, table.createdAt),
  ],
);

export const moderatorAccounts = pgTable('moderator_accounts', {
  accountId: uuid('account_id')
    .primaryKey()
    .references(() => accounts.id, { onDelete: 'cascade' }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});
export const reports = pgTable(
  'reports',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    reporterId: uuid('reporter_id').references(() => accounts.id, { onDelete: 'set null' }),
    requestId: uuid('request_id').notNull(),
    type: text('type').notNull(),
    targetId: uuid('target_id').notNull(),
    targetAccountId: uuid('target_account_id').references(() => accounts.id, {
      onDelete: 'set null',
    }),
    targetGroupId: uuid('target_group_id').references(() => groups.id, { onDelete: 'set null' }),
    parentConnectionId: uuid('parent_connection_id').references(() => connections.id, {
      onDelete: 'set null',
    }),
    reason: text('reason').notNull(),
    details: text('details').notNull(),
    evidence: jsonb('evidence').$type<{ label: string; body?: string }>().notNull(),
    status: text('status').default('open').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true, precision: 3 }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex('reports_request_idx').on(t.reporterId, t.requestId),
    index('reports_queue_idx').on(t.status, t.createdAt, t.id),
    index('reports_reporter_idx').on(t.reporterId, t.createdAt),
    index('reports_target_account_idx').on(t.targetAccountId),
    index('reports_target_group_idx').on(t.targetGroupId),
    index('reports_connection_idx').on(t.parentConnectionId),
    index('reports_retention_idx').on(t.createdAt, t.id),
  ],
);
export const moderationEvents = pgTable(
  'moderation_events',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    reportId: uuid('report_id')
      .notNull()
      .references(() => reports.id, { onDelete: 'cascade' }),
    actorId: uuid('actor_id').references(() => accounts.id, { onDelete: 'set null' }),
    action: text('action').notNull(),
    note: text('note').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true, precision: 3 }).defaultNow().notNull(),
  },
  (t) => [
    index('moderation_events_report_idx').on(t.reportId, t.createdAt),
    index('moderation_events_actor_idx').on(t.actorId),
  ],
);
