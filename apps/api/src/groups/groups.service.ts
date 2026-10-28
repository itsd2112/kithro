import {
  Injectable,
  ForbiddenException,
  BadRequestException,
  ConflictException,
  NotFoundException,
  HttpException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { and, eq, gt, lt, asc, desc, ilike, or, sql, isNull, inArray, type SQL } from 'drizzle-orm';
import { z } from 'zod';
import {
  interestSchema,
  groupSchema,
  groupMessageSchema,
  sendGroupMessageSchema,
  type CreateGroupInput,
  type AccountProfile,
} from '@aaspaas/contracts';
import { DatabaseService } from '../database/database.service.js';
import { accounts, profiles, groups, groupMemberships, groupMessages } from '../database/schema.js';

const filtersSchema = z.object({
  locality: z.string().trim().max(100).optional(),
  district: z.string().trim().max(100).optional(),
  q: z.string().trim().max(100).optional(),
  interest: z.enum(interestSchema.options).optional(),
  cursor: z.string().max(220).optional(),
});
const cursorSchema = z.object({ createdAt: z.iso.datetime(), id: z.uuid() });
const pageSize = 20;

@Injectable()
export class GroupsService {
  constructor(private readonly database: DatabaseService) {}
  private async safe<T>(work: () => Promise<T>): Promise<T> {
    try {
      return await work();
    } catch (error) {
      if (error instanceof HttpException) throw error;
      throw new ServiceUnavailableException(
        'Groups are temporarily unavailable. Please try again.',
      );
    }
  }
  private fields(viewerId: string | null) {
    return {
      id: groups.id,
      name: groups.name,
      description: groups.description,
      interest: groups.interest,
      locality: groups.locality,
      district: groups.district,
      createdAt: groups.createdAt,
      members: sql<number>`(SELECT count(*)::int FROM ${groupMemberships} WHERE ${groupMemberships.groupId} = ${groups.id})`,
      membership: viewerId
        ? sql<
            'owner' | 'member' | null
          >`CASE WHEN ${groups.ownerId} = ${viewerId}::uuid THEN 'owner' WHEN EXISTS (SELECT 1 FROM ${groupMemberships} WHERE ${groupMemberships.groupId} = ${groups.id} AND ${groupMemberships.accountId} = ${viewerId}::uuid) THEN 'member' ELSE NULL END`
        : sql<null>`NULL`,
    };
  }
  private serialize(row: { createdAt: Date; [key: string]: unknown }) {
    return groupSchema.parse({ ...row, createdAt: row.createdAt.toISOString() });
  }
  async list(query: unknown, viewerId: string | null, mine = false) {
    return this.safe(async () => {
      const parsed = filtersSchema.safeParse(query);
      if (!parsed.success) throw new BadRequestException('Check your group search filters.');
      const f = parsed.data;
      const where: SQL[] = [isNull(groups.closedAt)];
      if (f.locality) where.push(sql`lower(${groups.locality}) = lower(${f.locality})`);
      if (f.district) where.push(sql`lower(${groups.district}) = lower(${f.district})`);
      if (f.interest) where.push(eq(groups.interest, f.interest));
      if (f.q) {
        const pattern = '%' + f.q.replace(/[\\%_]/g, '\\$&') + '%';
        where.push(or(ilike(groups.name, pattern), ilike(groups.description, pattern))!);
      }
      if (mine) {
        if (!viewerId) throw new BadRequestException('Sign in to view your groups.');
        where.push(
          sql`EXISTS (SELECT 1 FROM ${groupMemberships} WHERE ${groupMemberships.groupId} = ${groups.id} AND ${groupMemberships.accountId} = ${viewerId}::uuid)`,
        );
      }
      if (f.cursor) {
        let cursor;
        try {
          cursor = cursorSchema.parse(
            JSON.parse(Buffer.from(f.cursor, 'base64url').toString('utf8')),
          );
        } catch {
          throw new BadRequestException('Invalid page cursor.');
        }
        where.push(
          sql`(${groups.createdAt},${groups.id}) < (${cursor.createdAt}::timestamptz,${cursor.id}::uuid)`,
        );
      }
      const rows = await this.database.db
        .select(this.fields(viewerId))
        .from(groups)
        .where(and(...where))
        .orderBy(sql`${groups.createdAt} DESC`, sql`${groups.id} DESC`)
        .limit(pageSize + 1);
      const more = rows.length > pageSize;
      const page = rows.slice(0, pageSize);
      const last = page.at(-1);
      return {
        groups: page.map((row) => this.serialize(row)),
        nextCursor:
          more && last
            ? Buffer.from(
                JSON.stringify({ createdAt: last.createdAt.toISOString(), id: last.id }),
              ).toString('base64url')
            : null,
      };
    });
  }
  async recommended(user: AccountProfile) {
    return this.safe(async () => {
      if (!user.district || !user.interests.length) return { groups: [], nextCursor: null };
      const locality = user.locality ?? '';
      const rows = await this.database.db
        .select(this.fields(user.id))
        .from(groups)
        .where(
          and(
            isNull(groups.closedAt),
            eq(sql`lower(${groups.district})`, user.district.toLocaleLowerCase()),
            inArray(groups.interest, user.interests),
            sql`${groups.ownerId} <> ${user.id}::uuid`,
            sql`NOT EXISTS (SELECT 1 FROM ${groupMemberships} WHERE ${groupMemberships.groupId} = ${groups.id} AND ${groupMemberships.accountId} = ${user.id}::uuid)`,
          ),
        )
        .orderBy(
          sql`CASE WHEN lower(${groups.locality}) = lower(${locality}) THEN 0 ELSE 1 END`,
          desc(groups.createdAt),
          desc(groups.id),
        )
        .limit(3);
      return { groups: rows.map((row) => this.serialize(row)), nextCursor: null };
    });
  }
  async get(id: string, viewerId: string | null) {
    return this.safe(async () => {
      const [row] = await this.database.db
        .select(this.fields(viewerId))
        .from(groups)
        .where(and(eq(groups.id, id), isNull(groups.closedAt)))
        .limit(1);
      if (!row) throw new NotFoundException('This group could not be found.');
      return this.serialize(row);
    });
  }
  async create(ownerId: string, input: CreateGroupInput) {
    return this.safe(async () => {
      const id = await this.database.db.transaction(async (tx) => {
        await tx
          .select({ id: accounts.id })
          .from(accounts)
          .where(eq(accounts.id, ownerId))
          .for('update');
        const [existing] = await tx
          .select()
          .from(groups)
          .where(and(eq(groups.ownerId, ownerId), eq(groups.requestId, input.requestId)));
        if (existing) {
          for (const key of ['name', 'description', 'interest', 'locality', 'district'] as const)
            if (existing[key] !== input[key])
              throw new ConflictException(
                'This request was already used. Reopen the form to create a different group.',
              );
          return existing.id;
        }
        const recent = await tx
          .select({ count: sql<number>`count(*)::int` })
          .from(groups)
          .where(
            and(
              eq(groups.ownerId, ownerId),
              gt(groups.createdAt, new Date(Date.now() - 86400_000)),
            ),
          );
        if ((recent[0]?.count ?? 0) >= 10)
          throw new HttpException(
            'You can create up to 10 groups in 24 hours. Please try later.',
            429,
          );
        const [group] = await tx
          .insert(groups)
          .values({ ...input, ownerId })
          .returning({ id: groups.id });
        if (!group) throw new Error('Group creation failed');
        await tx.insert(groupMemberships).values({ groupId: group.id, accountId: ownerId });
        return group.id;
      });
      return this.get(id, ownerId);
    });
  }
  async membership(id: string, accountId: string, join: boolean) {
    return this.safe(async () => {
      await this.database.db.transaction(async (tx) => {
        await tx
          .select({ id: accounts.id })
          .from(accounts)
          .where(eq(accounts.id, accountId))
          .for('no key update');
        const [group] = await tx
          .select({ ownerId: groups.ownerId, closedAt: groups.closedAt })
          .from(groups)
          .where(eq(groups.id, id))
          .for('update');
        if (!group || group.closedAt) throw new NotFoundException('This group could not be found.');
        if (join)
          await tx
            .insert(groupMemberships)
            .values({ groupId: id, accountId })
            .onConflictDoNothing();
        else {
          if (group.ownerId === accountId)
            throw new ConflictException('Group owners cannot leave their group yet.');
          await tx
            .delete(groupMemberships)
            .where(
              and(eq(groupMemberships.groupId, id), eq(groupMemberships.accountId, accountId)),
            );
        }
      });
      return this.get(id, accountId);
    });
  }
  private messageDto(
    row: typeof groupMessages.$inferSelect & { senderName: string },
    actorId: string,
  ) {
    return groupMessageSchema.parse({
      ...row,
      body: row.hiddenAt ? 'Message removed by moderation.' : row.body,
      mine: row.senderId === actorId,
      removed: Boolean(row.hiddenAt),
      createdAt: row.createdAt.toISOString(),
    });
  }
  async messages(id: string, actorId: string, query: unknown) {
    return this.safe(async () => {
      const cursor = z.coerce.number().int().min(1).max(2147483647);
      const parsed = z
        .object({
          before: cursor.optional(),
          after: z.coerce.number().int().min(0).max(2147483647).optional(),
        })
        .safeParse(query);
      if (!parsed.success || (parsed.data.before !== undefined && parsed.data.after !== undefined))
        throw new BadRequestException('Check your message cursor.');
      const f = parsed.data;
      return this.database.db.transaction(async (tx) => {
        const [group] = await tx.select().from(groups).where(eq(groups.id, id)).for('share');
        if (!group || group.closedAt) throw new NotFoundException('This group could not be found.');
        const [member] = await tx
          .select()
          .from(groupMemberships)
          .where(and(eq(groupMemberships.groupId, id), eq(groupMemberships.accountId, actorId)));
        if (!member) throw new ForbiddenException('Join this group to read and send messages.');
        const where = [eq(groupMessages.groupId, id)];
        if (f.before) where.push(lt(groupMessages.sequence, f.before));
        if (f.after !== undefined) where.push(gt(groupMessages.sequence, f.after));
        const rows = await tx
          .select({ message: groupMessages, senderName: profiles.displayName })
          .from(groupMessages)
          .innerJoin(profiles, eq(profiles.accountId, groupMessages.senderId))
          .where(and(...where))
          .orderBy(
            f.after !== undefined ? asc(groupMessages.sequence) : desc(groupMessages.sequence),
          )
          .limit(51);
        const page = rows.slice(0, 50);
        if (f.after === undefined) page.reverse();
        return {
          messages: page.map((r) =>
            this.messageDto({ ...r.message, senderName: r.senderName }, actorId),
          ),
          hasEarlier: f.after === undefined && rows.length > 50,
          latestSequence: group.latestSequence,
          revision: group.chatRevision,
        };
      });
    });
  }
  async sendMessage(id: string, actorId: string, input: unknown) {
    return this.safe(async () => {
      const parsed = sendGroupMessageSchema.safeParse(input);
      if (!parsed.success) throw new BadRequestException('Write a message of 1–2000 characters.');
      const body = parsed.data;
      return this.database.db.transaction(async (tx) => {
        await tx
          .select({ id: accounts.id })
          .from(accounts)
          .where(eq(accounts.id, actorId))
          .for('update');
        const [group] = await tx.select().from(groups).where(eq(groups.id, id)).for('update');
        if (!group || group.closedAt) throw new NotFoundException('This group could not be found.');
        const [member] = await tx
          .select()
          .from(groupMemberships)
          .where(and(eq(groupMemberships.groupId, id), eq(groupMemberships.accountId, actorId)));
        if (!member) throw new ForbiddenException('Join this group to read and send messages.');
        const [profile] = await tx
          .select({ senderName: profiles.displayName })
          .from(profiles)
          .where(eq(profiles.accountId, actorId));
        if (!profile) throw new ForbiddenException('Complete your profile first.');
        const [existing] = await tx
          .select()
          .from(groupMessages)
          .where(
            and(
              eq(groupMessages.groupId, id),
              eq(groupMessages.senderId, actorId),
              eq(groupMessages.clientMessageId, body.clientMessageId),
            ),
          );
        if (existing) {
          if (existing.body !== body.body)
            throw new ConflictException('This message was already sent with different text.');
          return this.messageDto({ ...existing, ...profile }, actorId);
        }
        const [recent] = await tx
          .select({ count: sql<number>`count(*)::int` })
          .from(groupMessages)
          .where(
            and(
              eq(groupMessages.senderId, actorId),
              gt(groupMessages.createdAt, new Date(Date.now() - 60_000)),
            ),
          );
        if ((recent?.count ?? 0) >= 60)
          throw new HttpException('Please wait a moment before sending more messages.', 429);
        const sequence = group.latestSequence + 1;
        await tx.update(groups).set({ latestSequence: sequence }).where(eq(groups.id, id));
        const [saved] = await tx
          .insert(groupMessages)
          .values({ ...body, groupId: id, senderId: actorId, sequence })
          .returning();
        if (!saved) throw new Error('Message insert failed');
        return this.messageDto({ ...saved, ...profile }, actorId);
      });
    });
  }
}
