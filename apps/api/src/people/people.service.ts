import { createHash } from 'node:crypto';
import {
  Injectable,
  BadRequestException,
  ForbiddenException,
  NotFoundException,
  ConflictException,
  HttpException,
  ServiceUnavailableException,
} from '@nestjs/common';
import {
  and,
  or,
  eq,
  ne,
  gt,
  lt,
  inArray,
  isNotNull,
  sql,
  ilike,
  asc,
  desc,
  type SQL,
} from 'drizzle-orm';
import { z } from 'zod';
import {
  ageInYears,
  indiaCalendarDate,
  personSchema,
  specificInterestCatalog,
  maxSpecificInterests,
  type Person,
  type ConnectionPreference,
  type ConnectionSection,
} from '@aaspaas/contracts';
import { DatabaseService } from '../database/database.service.js';
import { accounts, profiles, connections, directMessages } from '../database/schema.js';
type Profile = typeof profiles.$inferSelect;
type Pair = typeof connections.$inferSelect;
type Tx = Parameters<Parameters<DatabaseService['db']['transaction']>[0]>[0];
const filters = z.object({
  q: z.string().trim().max(100).optional(),
  locality: z.string().trim().max(100).optional(),
  district: z.string().trim().max(100).optional(),
  interest: z.enum(['Study', 'Fitness', 'Sports', 'Learning', 'Hobbies']).optional(),
  topic: z.enum(specificInterestCatalog.map((item) => item.id)).optional(),
  cursor: z
    .string()
    .max(800)
    .regex(/^[A-Za-z0-9_-]+$/)
    .optional(),
});
const messageQuery = z
  .object({
    after: z.coerce.number().int().min(0).max(2147483647).optional(),
    before: z.coerce.number().int().min(1).max(2147483647).optional(),
    generation: z.coerce.number().int().min(1).max(2147483647).optional(),
  })
  .refine((v) => v.after === undefined || v.before === undefined);
const specificSearch = (query: string): SQL | undefined => {
  const ids = specificInterestCatalog
    .filter((item) =>
      [item.label, item.labelHi].some((label) =>
        label.toLocaleLowerCase().includes(query.toLocaleLowerCase()),
      ),
    )
    .map((item) => item.id);
  return ids.length
    ? sql`${profiles.specificInterests} && ARRAY[${sql.join(
        ids.map((id) => sql`${id}`),
        sql`, `,
      )}]::text[]`
    : undefined;
};
const adult = (p: { birthDate: string | null; onboardedAt: Date | null }) =>
  p.onboardedAt !== null && (ageInYears(p.birthDate) ?? -1) >= 18;
const allows = (preference: ConnectionPreference | null, gender: Profile['gender']) =>
  !preference || preference === 'any' || preference === gender;
const parties = (actor: string, target: string) => {
  const a = actor.toLowerCase(),
    b = target.toLowerCase();
  if (a === b) throw new BadRequestException('Choose another person.');
  return a < b ? { accountA: a, accountB: b } : { accountA: b, accountB: a };
};

@Injectable()
export class PeopleService {
  constructor(private readonly database: DatabaseService) {}
  private async safe<T>(work: () => Promise<T>): Promise<T> {
    try {
      return await work();
    } catch (e) {
      if (e instanceof HttpException) throw e;
      throw new ServiceUnavailableException(
        'Connections are temporarily unavailable. Please try again.',
      );
    }
  }
  private async viewer(id: string) {
    const [p] = await this.database.db.select().from(profiles).where(eq(profiles.accountId, id));
    if (!p || !adult(p))
      throw new ForbiddenException(
        'People connections are currently available to adults (18+) with a completed profile.',
      );
    return p;
  }
  private dto(profile: Profile, viewer: Profile, pair: Pair | null): Person {
    const age = ageInYears(profile.birthDate);
    if (age === null || age < 18) throw new ForbiddenException('This profile is unavailable.');
    const status =
      pair?.state === 'accepted'
        ? 'accepted'
        : pair?.state === 'pending'
          ? pair.requesterId === viewer.accountId
            ? 'outgoing'
            : 'incoming'
          : pair && pair.state !== 'none' && pair.updatedAt.getTime() > Date.now() - 7 * 86400_000
            ? 'cooldown'
            : 'none';
    return personSchema.parse({
      id: profile.accountId,
      displayName: profile.displayName,
      locality: profile.locality ?? '',
      district: profile.district ?? '',
      age,
      gender: profile.gender === 'prefer_not_to_say' ? null : profile.gender,
      interests: profile.interests,
      specificInterests: profile.specificInterests,
      sharedSpecificInterests: profile.specificInterests.filter((id) =>
        viewer.specificInterests.includes(id),
      ),
      sharedInterests: profile.interests.filter((i) => viewer.interests.includes(i)),
      purpose: profile.connectionPurpose,
      connectionId: pair?.id ?? null,
      status,
    });
  }
  async discover(actorId: string, query: unknown) {
    return this.safe(async () => {
      const viewer = await this.viewer(actorId);
      if (!viewer.discoverable)
        throw new ForbiddenException('Enable people discovery in your profile first.');
      const parsed = filters.safeParse(query);
      if (!parsed.success) throw new BadRequestException('Check your people search filters.');
      const f = parsed.data;
      if (
        f.topic &&
        f.interest &&
        specificInterestCatalog.find((item) => item.id === f.topic)!.category !== f.interest
      )
        throw new BadRequestException('Choose a specific interest from this category.');
      const score = sql<number>`(SELECT count(*)::int FROM unnest(${profiles.specificInterests}) AS shared_topic(id) WHERE shared_topic.id=ANY(ARRAY[${sql.join(
        viewer.specificInterests.map((id) => sql`${id}`),
        sql`, `,
      )}]::text[]))`;
      const fingerprint = createHash('sha256')
        .update(
          JSON.stringify({
            actorId,
            criteria: [
              viewer.interests,
              viewer.specificInterests,
              viewer.gender,
              viewer.connectionPreference,
            ],
            q: f.q ?? '',
            locality: f.locality ?? '',
            district: f.district ?? '',
            interest: f.interest ?? '',
            topic: f.topic ?? '',
          }),
        )
        .digest('hex');
      const where: SQL[] = [
        ne(profiles.accountId, actorId),
        eq(profiles.discoverable, true),
        isNotNull(profiles.onboardedAt),
        sql`EXISTS (SELECT 1 FROM ${accounts} WHERE ${accounts.id}=${profiles.accountId} AND ${accounts.suspendedAt} IS NULL)`,
        sql`${profiles.birthDate} <= ${indiaCalendarDate()}::date - interval '18 years'`,
        sql`${profiles.interests} && ARRAY[${sql.join(
          viewer.interests.map((i) => sql`${i}`),
          sql`, `,
        )}]::text[]`,
        sql`(${connections.id} IS NULL OR (NOT ${connections.blockedA} AND NOT ${connections.blockedB}))`,
      ];
      if (viewer.connectionPreference && viewer.connectionPreference !== 'any')
        where.push(eq(profiles.gender, viewer.connectionPreference));
      where.push(
        sql`(${profiles.connectionPreference} IS NULL OR ${profiles.connectionPreference} = 'any' OR ${profiles.connectionPreference}::text = ${viewer.gender}::text)`,
      );
      if (f.locality) where.push(sql`lower(${profiles.locality})=lower(${f.locality})`);
      if (f.district) where.push(sql`lower(${profiles.district})=lower(${f.district})`);
      if (f.interest) where.push(sql`${f.interest}=ANY(${profiles.interests})`);
      if (f.topic) where.push(sql`${profiles.specificInterests} @> ARRAY[${f.topic}]::text[]`);
      if (f.cursor) {
        try {
          const cursor = z
            .object({
              id: z.uuid(),
              score: z.number().int().min(0).max(maxSpecificInterests),
              fingerprint: z.string(),
            })
            .parse(JSON.parse(Buffer.from(f.cursor, 'base64url').toString('utf8')));
          if (cursor.fingerprint !== fingerprint) throw new Error('Discovery criteria changed');
          where.push(
            or(
              lt(score, cursor.score),
              and(eq(score, cursor.score), gt(profiles.accountId, cursor.id)),
            )!,
          );
        } catch {
          throw new BadRequestException(
            'Your discovery filters changed or the cursor is invalid. Refresh the list.',
          );
        }
      }
      if (f.q) {
        const pattern = '%' + f.q.replace(/[\\%_]/g, '\\$&') + '%';
        where.push(
          or(
            ilike(profiles.displayName, pattern),
            ilike(profiles.connectionPurpose, pattern),
            specificSearch(f.q),
          )!,
        );
      }
      const rows = await this.database.db
        .select({ profile: profiles, pair: connections, matchScore: score })
        .from(profiles)
        .leftJoin(
          connections,
          or(
            and(eq(connections.accountA, actorId), eq(connections.accountB, profiles.accountId)),
            and(eq(connections.accountB, actorId), eq(connections.accountA, profiles.accountId)),
          ),
        )
        .where(and(...where))
        .orderBy(desc(score), asc(profiles.accountId))
        .limit(21);
      const page = rows.slice(0, 20);
      return {
        people: page
          .filter((r) => adult(r.profile))
          .map((r) => this.dto(r.profile, viewer, r.pair)),
        nextCursor:
          rows.length > 20
            ? Buffer.from(
                JSON.stringify({
                  id: page.at(-1)!.profile.accountId,
                  score: page.at(-1)!.matchScore,
                  fingerprint,
                }),
              ).toString('base64url')
            : null,
      };
    });
  }
  private async ensure(tx: Tx, actor: string, target: string) {
    const pair = parties(actor, target);
    const exists = await tx
      .select({ id: accounts.id })
      .from(accounts)
      .where(inArray(accounts.id, [pair.accountA, pair.accountB]));
    if (exists.length !== 2) throw new NotFoundException('This person is unavailable.');
    await tx.insert(connections).values(pair).onConflictDoNothing();
    const [row] = await tx
      .select()
      .from(connections)
      .where(and(eq(connections.accountA, pair.accountA), eq(connections.accountB, pair.accountB)))
      .for('update');
    if (!row) throw new NotFoundException('Connection unavailable.');
    return row;
  }
  private async lock(tx: Tx, id: string, actor: string, read = false) {
    const [row] = await tx
      .select()
      .from(connections)
      .where(eq(connections.id, id))
      .for(read ? 'share' : 'update');
    if (!row || ![row.accountA, row.accountB].includes(actor) || row.blockedA || row.blockedB)
      throw new NotFoundException('Connection unavailable.');
    return row;
  }
  private async eligible(tx: Tx, pair: Pair, forNew: boolean) {
    const active = await tx
      .select({ id: accounts.id })
      .from(accounts)
      .where(
        and(
          inArray(accounts.id, [pair.accountA, pair.accountB]),
          sql`${accounts.suspendedAt} IS NULL`,
        ),
      );
    if (active.length !== 2) throw new ForbiddenException('This connection is unavailable.');
    const rows = await tx
      .select()
      .from(profiles)
      .where(inArray(profiles.accountId, [pair.accountA, pair.accountB]))
      .orderBy(asc(profiles.accountId))
      .for('share');
    const a = rows.find((p) => p.accountId === pair.accountA),
      b = rows.find((p) => p.accountId === pair.accountB);
    if (!a || !b || !adult(a) || !adult(b))
      throw new ForbiddenException('This connection is no longer eligible for private chat.');
    if (
      forNew &&
      (!a.discoverable ||
        !b.discoverable ||
        !a.interests.some((i) => b.interests.includes(i)) ||
        !allows(a.connectionPreference, b.gender) ||
        !allows(b.connectionPreference, a.gender))
    )
      throw new ForbiddenException('This person is not currently available for a connection.');
    return rows;
  }
  async request(actor: string, target: string) {
    return this.safe(() =>
      this.database.db.transaction(async (tx) => {
        const ids = parties(actor, target);
        await tx
          .select({ id: accounts.id })
          .from(accounts)
          .where(inArray(accounts.id, [ids.accountA, ids.accountB]))
          .orderBy(asc(accounts.id))
          .for('no key update');
        const pair = await this.ensure(tx, actor, target);
        if (pair.blockedA || pair.blockedB)
          throw new NotFoundException('This person is unavailable.');
        await this.eligible(tx, pair, true);
        if (pair.state === 'pending') {
          if (pair.requesterId !== actor)
            throw new ConflictException(
              'You already have a request from this person. Review it in Connections.',
            );
          return { ok: true };
        }
        if (pair.state === 'accepted') return { ok: true };
        if (pair.state !== 'none' && pair.updatedAt.getTime() > Date.now() - 7 * 86400_000)
          throw new ConflictException(
            'Please wait seven days before requesting this connection again.',
          );
        const sent = await tx
          .select({ count: sql<number>`count(*)::int` })
          .from(connections)
          .where(
            and(
              eq(connections.requesterId, actor),
              gt(connections.requestedAt, new Date(Date.now() - 86400_000)),
            ),
          );
        const incoming = await tx
          .select({ count: sql<number>`count(*)::int` })
          .from(connections)
          .where(
            and(
              eq(connections.state, 'pending'),
              ne(connections.requesterId, target),
              or(eq(connections.accountA, target), eq(connections.accountB, target)),
            ),
          );
        if ((sent[0]?.count ?? 0) >= 30 || (incoming[0]?.count ?? 0) >= 100)
          throw new HttpException('Please try connecting later.', 429);
        await tx
          .update(connections)
          .set({
            state: 'pending',
            requesterId: actor,
            requestedAt: new Date(),
            updatedAt: new Date(),
          })
          .where(eq(connections.id, pair.id));
        return { ok: true };
      }),
    );
  }
  async list(actor: string, query: unknown) {
    return this.safe(async () => {
      const viewer = await this.viewer(actor);
      const parsed = z
        .object({
          section: z.enum(['chats', 'connected', 'incoming', 'outgoing']).default('chats'),
          q: z.string().trim().max(100).default(''),
          interest: z.enum(['Study', 'Fitness', 'Sports', 'Learning', 'Hobbies']).optional(),
          cursor: z
            .string()
            .max(1000)
            .regex(/^[A-Za-z0-9_-]+$/)
            .optional(),
        })
        .safeParse(query);
      if (!parsed.success) throw new BadRequestException('Check your connection filters.');
      const f = parsed.data;
      const sections: Record<ConnectionSection, SQL> = {
        chats: and(eq(connections.state, 'accepted'), gt(connections.latestSequence, 0))!,
        connected: eq(connections.state, 'accepted'),
        incoming: and(eq(connections.state, 'pending'), ne(connections.requesterId, actor))!,
        outgoing: and(eq(connections.state, 'pending'), eq(connections.requesterId, actor))!,
      };
      // Match ageInYears' birthday rule (including leap days) in the database,
      // so eligibility filtering happens before counts and page boundaries.
      const age = sql`extract(year from ${indiaCalendarDate()}::date) - extract(year from ${profiles.birthDate}) - CASE WHEN to_char(${profiles.birthDate},'MMDD') > to_char(${indiaCalendarDate()}::date,'MMDD') THEN 1 ELSE 0 END`;
      const scope = and(
        or(eq(connections.accountA, actor), eq(connections.accountB, actor)),
        eq(connections.blockedA, false),
        eq(connections.blockedB, false),
        inArray(connections.state, ['accepted', 'pending']),
        isNotNull(profiles.onboardedAt),
        sql`EXISTS (SELECT 1 FROM ${accounts} WHERE ${accounts.id}=${profiles.accountId} AND ${accounts.suspendedAt} IS NULL)`,
        sql`(${age}) BETWEEN 18 AND 130`,
        or(eq(connections.state, 'accepted'), eq(profiles.discoverable, true)),
      )!;
      const partner = eq(
        profiles.accountId,
        sql`CASE WHEN ${connections.accountA}=${actor} THEN ${connections.accountB} ELSE ${connections.accountA} END`,
      );
      const where: SQL[] = [scope, sections[f.section]];
      if (f.q) {
        const pattern = '%' + f.q.replace(/[\\%_]/g, '\\$&') + '%';
        where.push(
          or(
            ilike(profiles.displayName, pattern),
            ilike(profiles.locality, pattern),
            ilike(profiles.district, pattern),
            ilike(profiles.connectionPurpose, pattern),
            sql`array_to_string(${profiles.interests},' ') ILIKE ${pattern}`,
            specificSearch(f.q),
          )!,
        );
      }
      if (f.interest) where.push(sql`${f.interest}=ANY(${profiles.interests})`);
      if (f.cursor) {
        try {
          const cursor = z
            .object({
              section: z.string(),
              q: z.string(),
              interest: z.string(),
              at: z.iso.datetime(),
              id: z.uuid(),
            })
            .parse(JSON.parse(Buffer.from(f.cursor, 'base64url').toString('utf8')));
          if (
            cursor.section !== f.section ||
            cursor.q !== f.q ||
            cursor.interest !== (f.interest ?? '')
          )
            throw new Error('Filter mismatch');
          where.push(
            or(
              lt(connections.updatedAt, new Date(cursor.at)),
              and(eq(connections.updatedAt, new Date(cursor.at)), lt(connections.id, cursor.id)),
            )!,
          );
        } catch {
          throw new BadRequestException('Invalid connection cursor. Refresh this list.');
        }
      }
      const [totals] = await this.database.db
        .select({
          chats: sql<number>`count(*) FILTER (WHERE ${sections.chats})::int`,
          connected: sql<number>`count(*) FILTER (WHERE ${sections.connected})::int`,
          incoming: sql<number>`count(*) FILTER (WHERE ${sections.incoming})::int`,
          outgoing: sql<number>`count(*) FILTER (WHERE ${sections.outgoing})::int`,
        })
        .from(connections)
        .innerJoin(profiles, partner)
        .where(scope);
      const rows = await this.database.db
        .select({
          profile: profiles,
          pair: connections,
          lastMessage: sql<{
            body: string;
            mine: boolean;
            removed: boolean;
            createdAt: string;
          } | null>`(SELECT json_build_object('body',CASE WHEN dm.hidden_at IS NOT NULL THEN 'Message removed by moderation.' ELSE left(dm.body,160) END,'mine',dm.sender_id=${actor},'removed',dm.hidden_at IS NOT NULL,'createdAt',dm.created_at) FROM direct_messages dm WHERE ${connections.state}='accepted' AND dm.connection_id=${connections.id} AND dm.generation=${connections.generation} AND dm.sequence=${connections.latestSequence})`,
        })
        .from(connections)
        .innerJoin(profiles, partner)
        .where(and(...where))
        .orderBy(desc(connections.updatedAt), desc(connections.id))
        .limit(26);
      const page = rows.slice(0, 25),
        last = page.at(-1);
      return {
        section: f.section,
        items: page.map((row) => ({
          ...this.dto(row.profile, viewer, row.pair),
          updatedAt: row.pair.updatedAt.toISOString(),
          lastMessage: row.lastMessage
            ? { ...row.lastMessage, createdAt: new Date(row.lastMessage.createdAt).toISOString() }
            : null,
        })),
        nextCursor:
          rows.length > 25 && last
            ? Buffer.from(
                JSON.stringify({
                  section: f.section,
                  q: f.q,
                  interest: f.interest ?? '',
                  at: last.pair.updatedAt.toISOString(),
                  id: last.pair.id,
                }),
              ).toString('base64url')
            : null,
        counts: totals ?? { chats: 0, connected: 0, incoming: 0, outgoing: 0 },
      };
    });
  }
  async action(actor: string, id: string, action: 'accept' | 'decline' | 'cancel' | 'remove') {
    return this.safe(() =>
      this.database.db.transaction(async (tx) => {
        const pair = await this.lock(tx, id, actor);
        if (action === 'accept') {
          if (pair.state === 'accepted') return { ok: true };
          if (pair.state !== 'pending' || pair.requesterId === actor)
            throw new ForbiddenException('Only the recipient can accept this request.');
          await this.eligible(tx, pair, true);
          await tx
            .update(connections)
            .set({
              state: 'accepted',
              generation: pair.generation + 1,
              latestSequence: 0,
              updatedAt: new Date(),
            })
            .where(eq(connections.id, id));
        } else {
          if (action === 'remove') {
            if (pair.state === 'removed') return { ok: true };
            if (pair.state !== 'accepted')
              throw new ConflictException('This connection is not accepted.');
          } else if (
            pair.state !== 'pending' ||
            (action === 'cancel' ? pair.requesterId !== actor : pair.requesterId === actor)
          )
            throw new ForbiddenException('This action is not available for this request.');
          await tx
            .update(connections)
            .set({
              state:
                action === 'remove' ? 'removed' : action === 'cancel' ? 'cancelled' : 'declined',
              updatedAt: new Date(),
            })
            .where(eq(connections.id, id));
        }
        return { ok: true };
      }),
    );
  }
  async block(actor: string, target: string, blocked: boolean) {
    return this.safe(() =>
      this.database.db.transaction(async (tx) => {
        const ids = parties(actor, target);
        let pair: Pair;
        if (blocked) pair = await this.ensure(tx, actor, target);
        else {
          const [existing] = await tx
            .select()
            .from(connections)
            .where(
              and(eq(connections.accountA, ids.accountA), eq(connections.accountB, ids.accountB)),
            )
            .for('update');
          if (!existing) return { ok: true };
          pair = existing;
        }
        await tx
          .update(connections)
          .set({
            [actor === pair.accountA ? 'blockedA' : 'blockedB']: blocked,
            state: 'removed',
            updatedAt: new Date(),
          })
          .where(eq(connections.id, pair.id));
        return { ok: true };
      }),
    );
  }
  async blocked(actor: string) {
    return this.safe(async () => {
      const rows = await this.database.db
        .select()
        .from(connections)
        .where(
          or(
            and(eq(connections.accountA, actor), eq(connections.blockedA, true)),
            and(eq(connections.accountB, actor), eq(connections.blockedB, true)),
          ),
        )
        .limit(200);
      const ids = rows.map((p) => (p.accountA === actor ? p.accountB : p.accountA));
      if (!ids.length) return [];
      return this.database.db
        .select({ id: profiles.accountId, displayName: profiles.displayName })
        .from(profiles)
        .where(inArray(profiles.accountId, ids));
    });
  }
  async messages(actor: string, id: string, query: unknown) {
    return this.safe(() =>
      this.database.db.transaction(async (tx) => {
        const parsed = messageQuery.safeParse(query);
        if (!parsed.success) throw new BadRequestException('Invalid message cursor.');
        const f = parsed.data;
        const pair = await this.lock(tx, id, actor, true);
        if (pair.state !== 'accepted')
          throw new ForbiddenException('Chat opens only after a connection is accepted.');
        await this.eligible(tx, pair, false);
        if (f.generation !== undefined && f.generation !== pair.generation)
          throw new ConflictException('This connection changed. Reopen the chat.');
        const where: SQL[] = [
          eq(directMessages.connectionId, id),
          eq(directMessages.generation, pair.generation),
        ];
        if (f.after !== undefined) where.push(gt(directMessages.sequence, f.after));
        if (f.before !== undefined) where.push(lt(directMessages.sequence, f.before));
        const rows = await tx
          .select()
          .from(directMessages)
          .where(and(...where))
          .orderBy(
            f.after !== undefined ? asc(directMessages.sequence) : desc(directMessages.sequence),
          )
          .limit(50);
        if (f.after === undefined) rows.reverse();
        return {
          generation: pair.generation,
          revision: pair.chatRevision,
          messages: rows.map((row) => this.messageDto(row, actor)),
          hasEarlier: rows.length > 0 && rows[0]!.sequence > 1,
          latestSequence: pair.latestSequence,
        };
      }),
    );
  }
  private messageDto(row: typeof directMessages.$inferSelect, actor: string) {
    return {
      id: row.id,
      sequence: row.sequence,
      body: row.hiddenAt ? 'Message removed by moderation.' : row.body,
      mine: row.senderId === actor,
      removed: Boolean(row.hiddenAt),
      createdAt: row.createdAt.toISOString(),
    };
  }
  async send(
    actor: string,
    id: string,
    input: { generation: number; clientMessageId: string; body: string },
  ) {
    return this.safe(() =>
      this.database.db.transaction(async (tx) => {
        await tx
          .select({ id: accounts.id })
          .from(accounts)
          .where(eq(accounts.id, actor))
          .for('no key update');
        const pair = await this.lock(tx, id, actor);
        if (pair.state !== 'accepted')
          throw new ForbiddenException('Chat opens only after a connection is accepted.');
        await this.eligible(tx, pair, false);
        if (pair.generation !== input.generation)
          throw new ConflictException('This connection changed. Reopen the chat.');
        const [existing] = await tx
          .select()
          .from(directMessages)
          .where(
            and(
              eq(directMessages.connectionId, id),
              eq(directMessages.generation, pair.generation),
              eq(directMessages.senderId, actor),
              eq(directMessages.clientMessageId, input.clientMessageId),
            ),
          );
        if (existing) {
          if (existing.body !== input.body)
            throw new ConflictException('This message request was already used.');
          return this.messageDto(existing, actor);
        }
        const recent = await tx
          .select({ count: sql<number>`count(*)::int` })
          .from(directMessages)
          .where(
            and(
              eq(directMessages.senderId, actor),
              gt(directMessages.createdAt, new Date(Date.now() - 60_000)),
            ),
          );
        if ((recent[0]?.count ?? 0) >= 60)
          throw new HttpException('Please slow down before sending more messages.', 429);
        const [row] = await tx
          .insert(directMessages)
          .values({
            connectionId: id,
            generation: pair.generation,
            sequence: pair.latestSequence + 1,
            senderId: actor,
            clientMessageId: input.clientMessageId,
            body: input.body,
          })
          .returning();
        if (!row) throw new Error('Message not saved.');
        await tx
          .update(connections)
          .set({ latestSequence: row.sequence, updatedAt: new Date() })
          .where(eq(connections.id, id));
        return this.messageDto(row, actor);
      }),
    );
  }
}
