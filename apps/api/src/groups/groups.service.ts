import {
  Injectable,
  BadRequestException,
  ConflictException,
  NotFoundException,
  HttpException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { and, eq, gt, ilike, or, sql, type SQL } from 'drizzle-orm';
import { z } from 'zod';
import { groupSchema, type CreateGroupInput } from '@aaspaas/contracts';
import { DatabaseService } from '../database/database.service.js';
import { accounts, groups, groupMemberships } from '../database/schema.js';

const filtersSchema = z.object({
  locality: z.string().trim().max(100).optional(),
  district: z.string().trim().max(100).optional(),
  q: z.string().trim().max(100).optional(),
  interest: z.enum(['Study', 'Fitness', 'Sports', 'Learning', 'Hobbies']).optional(),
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
      const where: SQL[] = [];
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
  async get(id: string, viewerId: string | null) {
    return this.safe(async () => {
      const [row] = await this.database.db
        .select(this.fields(viewerId))
        .from(groups)
        .where(eq(groups.id, id))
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
        const [group] = await tx
          .select({ ownerId: groups.ownerId })
          .from(groups)
          .where(eq(groups.id, id))
          .for('key share');
        if (!group) throw new NotFoundException('This group could not be found.');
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
}
