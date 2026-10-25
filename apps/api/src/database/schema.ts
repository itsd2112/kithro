import {
  type AnyPgColumn,
  index,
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

// Account, group and messaging tables are added with their complete feature migrations.
