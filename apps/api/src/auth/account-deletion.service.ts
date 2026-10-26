import {
  Injectable,
  BadRequestException,
  ConflictException,
  UnauthorizedException,
  HttpException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { and, or, eq, inArray, ne, sql } from 'drizzle-orm';
import { z } from 'zod';
import { DatabaseService } from '../database/database.service.js';
import {
  accounts,
  groups,
  groupMemberships,
  groupMessages,
  connections,
  reports,
  moderatorAccounts,
} from '../database/schema.js';
type Tx = Parameters<Parameters<DatabaseService['db']['transaction']>[0]>[0];
@Injectable()
export class AccountDeletionService {
  constructor(private readonly database: DatabaseService) {}
  private async safe<T>(work: () => Promise<T>) {
    try {
      return await work();
    } catch (e) {
      if (e instanceof HttpException) throw e;
      throw new ServiceUnavailableException(
        'Could not confirm the account request. Reload the app to check its current state.',
      );
    }
  }
  private async summary(tx: Tx, actor: string) {
    const owned = await tx
      .select({ id: groups.id })
      .from(groups)
      .where(eq(groups.ownerId, actor))
      .orderBy(groups.id);
    const [joined] = await tx
      .select({ count: sql<number>`count(*)::int` })
      .from(groupMemberships)
      .innerJoin(groups, eq(groups.id, groupMemberships.groupId))
      .where(and(eq(groupMemberships.accountId, actor), ne(groups.ownerId, actor)));
    const [messages] = await tx
      .select({ count: sql<number>`count(*)::int` })
      .from(groupMessages)
      .where(eq(groupMessages.senderId, actor));
    const [network] = await tx
      .select({ count: sql<number>`count(*)::int` })
      .from(connections)
      .where(sql`${connections.accountA}=${actor} OR ${connections.accountB}=${actor}`);
    const [affected] = owned.length
      ? await tx
          .select({ count: sql<number>`count(DISTINCT ${groupMemberships.accountId})::int` })
          .from(groupMemberships)
          .where(
            and(
              inArray(
                groupMemberships.groupId,
                owned.map((g) => g.id),
              ),
              ne(groupMemberships.accountId, actor),
            ),
          )
      : [{ count: 0 }];
    return {
      ownedGroups: owned.length,
      joinedGroups: joined?.count ?? 0,
      groupMessages: messages?.count ?? 0,
      connections: network?.count ?? 0,
      otherMembersAffected: affected?.count ?? 0,
      groupVersion: createHash('sha256')
        .update(owned.map((g) => g.id).join(','))
        .digest('hex'),
    };
  }
  private sign(payload: string, csrf: string) {
    return createHmac('sha256', csrf).update(payload).digest('base64url');
  }
  async preview(actor: string, csrf: string) {
    return this.safe(() =>
      this.database.db.transaction(async (tx) => {
        const [account] = await tx
          .select({ id: accounts.id })
          .from(accounts)
          .where(eq(accounts.id, actor));
        if (!account) throw new UnauthorizedException('Please sign in again.');
        const { groupVersion, ...summary } = await this.summary(tx, actor);
        const expiresAt = new Date(Date.now() + 5 * 60_000).toISOString();
        const payload = Buffer.from(JSON.stringify({ actor, expiresAt, groupVersion })).toString(
          'base64url',
        );
        return { ...summary, expiresAt, token: payload + '.' + this.sign(payload, csrf) };
      }),
    );
  }
  async remove(actor: string, csrf: string, input: unknown) {
    return this.safe(async () => {
      const parsed = z
        .object({ confirmation: z.literal('DELETE'), token: z.string().max(1000) })
        .safeParse(input);
      if (!parsed.success)
        throw new BadRequestException('Type DELETE and review the account deletion details first.');
      const [payload, signature, extra] = parsed.data.token.split('.');
      if (!payload || !signature || extra !== undefined)
        throw new BadRequestException('Review deletion details again before continuing.');
      const expected = this.sign(payload, csrf);
      if (
        !/^[A-Za-z0-9_-]{43}$/.test(signature) ||
        signature.length !== expected.length ||
        !timingSafeEqual(Buffer.from(signature), Buffer.from(expected))
      )
        throw new BadRequestException('Review deletion details again before continuing.');
      let plan;
      try {
        plan = z
          .object({
            actor: z.uuid(),
            expiresAt: z.iso.datetime(),
            groupVersion: z.string().length(64),
          })
          .parse(JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')));
      } catch {
        throw new BadRequestException('Review deletion details again before continuing.');
      }
      if (plan.actor !== actor || Date.parse(plan.expiresAt) <= Date.now())
        throw new BadRequestException('Deletion details expired. Review them again.');
      return this.database.db.transaction(async (tx) => {
        const [account] = await tx
          .select({ id: accounts.id })
          .from(accounts)
          .where(eq(accounts.id, actor))
          .for('no key update');
        if (!account) throw new UnauthorizedException('Your account is no longer available.');
        const summary = await this.summary(tx, actor);
        if (summary.groupVersion !== plan.groupVersion)
          throw new ConflictException(
            'Your created groups changed. Review deletion details again.',
          );
        // Wait for active moderator actions before locking their report/group resources.
        await tx
          .select()
          .from(moderatorAccounts)
          .where(eq(moderatorAccounts.accountId, actor))
          .for('update');
        await tx
          .select({ id: reports.id })
          .from(reports)
          .where(
            or(
              eq(reports.reporterId, actor),
              eq(reports.targetAccountId, actor),
              sql`${reports.targetGroupId} IN (SELECT id FROM groups WHERE owner_id=${actor})`,
              sql`${reports.parentConnectionId} IN (SELECT id FROM connections WHERE account_a=${actor} OR account_b=${actor})`,
              sql`EXISTS (SELECT 1 FROM moderation_events WHERE report_id=${reports.id} AND actor_id=${actor})`,
            ),
          )
          .orderBy(reports.id)
          .for('update');
        // Lock existing private relationships before profile cascades, matching chat's
        // relationship-before-profile eligibility checks.
        await tx
          .select({ id: connections.id })
          .from(connections)
          .where(sql`${connections.accountA}=${actor} OR ${connections.accountB}=${actor}`)
          .orderBy(connections.id)
          .for('update');
        const authored = await tx
          .selectDistinct({ id: groupMessages.groupId })
          .from(groupMessages)
          .where(eq(groupMessages.senderId, actor));
        const owned = await tx
          .select({ id: groups.id })
          .from(groups)
          .where(eq(groups.ownerId, actor));
        const resourceIds = [...new Set([...authored, ...owned].map((g) => g.id))].sort();
        if (resourceIds.length)
          await tx
            .select({ id: groups.id })
            .from(groups)
            .where(inArray(groups.id, resourceIds))
            .orderBy(groups.id)
            .for('update');
        if (authored.length)
          await tx
            .update(groups)
            .set({ chatRevision: sql`${groups.chatRevision}+1` })
            .where(
              inArray(
                groups.id,
                authored.map((g) => g.id),
              ),
            );
        await tx.delete(groups).where(eq(groups.ownerId, actor));
        await tx.delete(accounts).where(eq(accounts.id, actor));
      });
    });
  }
}
