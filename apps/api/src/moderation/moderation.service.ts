import { reportRetentionCutoff } from './retention.service.js';
import {
  Injectable,
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
  HttpException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { and, or, eq, gt, lt, desc, sql, inArray } from 'drizzle-orm';
import { z } from 'zod';
import {
  ageInYears,
  reportInputSchema,
  reviewInputSchema,
  moderationReportSchema,
  type ModerationAction,
} from '@aaspaas/contracts';
import { DatabaseService } from '../database/database.service.js';
import {
  accounts,
  profiles,
  groups,
  groupMemberships,
  groupMessages,
  connections,
  directMessages,
  reports,
  moderatorAccounts,
  moderationEvents,
  sessions,
} from '../database/schema.js';
type Tx = Parameters<Parameters<DatabaseService['db']['transaction']>[0]>[0];
@Injectable()
export class ModerationService {
  constructor(private readonly database: DatabaseService) {}
  private async safe<T>(work: () => Promise<T>): Promise<T> {
    try {
      return await work();
    } catch (e) {
      if (e instanceof HttpException) throw e;
      throw new ServiceUnavailableException(
        'Reporting is temporarily unavailable. Please try again.',
      );
    }
  }
  async access(actor: string) {
    return this.safe(async () => ({
      canModerate:
        (
          await this.database.db
            .select()
            .from(moderatorAccounts)
            .where(eq(moderatorAccounts.accountId, actor))
        ).length > 0,
    }));
  }
  private async admin(actor: string, tx: Tx) {
    const [role] = await tx
      .select()
      .from(moderatorAccounts)
      .where(eq(moderatorAccounts.accountId, actor))
      .for('share');
    if (!role) throw new ForbiddenException('Moderator access is required.');
  }
  async report(actor: string, input: unknown) {
    return this.safe(async () => {
      const parsed = reportInputSchema.safeParse(input);
      if (!parsed.success)
        throw new BadRequestException(
          'Choose a report reason and keep details under 1000 characters.',
        );
      const data = parsed.data;
      return this.database.db.transaction(async (tx) => {
        await tx
          .select({ id: accounts.id })
          .from(accounts)
          .where(eq(accounts.id, actor))
          .for('update');
        const [retry] = await tx
          .select()
          .from(reports)
          .where(and(eq(reports.reporterId, actor), eq(reports.requestId, data.requestId)));
        if (retry) {
          if (
            retry.type !== data.type ||
            retry.targetId !== data.targetId ||
            retry.reason !== data.reason ||
            retry.details !== data.details
          )
            throw new ConflictException('This report request was already used.');
          return { id: retry.id };
        }
        let targetAccountId: string,
          targetGroupId: string | null = null,
          parentConnectionId: string | null = null;
        let evidence: { label: string; body?: string };
        if (data.type === 'person') {
          const [target] = await tx
            .select()
            .from(profiles)
            .where(eq(profiles.accountId, data.targetId));
          const [viewer] = await tx.select().from(profiles).where(eq(profiles.accountId, actor));
          if (
            !target ||
            target.accountId === actor ||
            !viewer ||
            (ageInYears(viewer.birthDate) ?? 0) < 18 ||
            (ageInYears(target.birthDate) ?? 0) < 18
          )
            throw new NotFoundException('This person is unavailable.');
          const [pair] = await tx
            .select()
            .from(connections)
            .where(
              or(
                and(eq(connections.accountA, actor), eq(connections.accountB, data.targetId)),
                and(eq(connections.accountB, actor), eq(connections.accountA, data.targetId)),
              ),
            );
          if (
            !pair &&
            !(
              viewer.discoverable &&
              target.discoverable &&
              viewer.interests.some((i) => target.interests.includes(i)) &&
              (!viewer.connectionPreference ||
                viewer.connectionPreference === 'any' ||
                viewer.connectionPreference === target.gender) &&
              (!target.connectionPreference ||
                target.connectionPreference === 'any' ||
                target.connectionPreference === viewer.gender)
            )
          )
            throw new NotFoundException('This person is unavailable.');
          targetAccountId = target.accountId;
          evidence = { label: target.displayName, body: target.connectionPurpose };
        } else if (data.type === 'group') {
          const [group] = await tx.select().from(groups).where(eq(groups.id, data.targetId));
          if (!group || group.closedAt) throw new NotFoundException('This group is unavailable.');
          if (group.ownerId === actor)
            throw new BadRequestException('You cannot report your own group.');
          targetGroupId = group.id;
          targetAccountId = group.ownerId;
          evidence = { label: group.name, body: group.description };
        } else if (data.type === 'group_message') {
          const [row] = await tx
            .select({ message: groupMessages, name: profiles.displayName, group: groups })
            .from(groupMessages)
            .innerJoin(profiles, eq(profiles.accountId, groupMessages.senderId))
            .innerJoin(groups, eq(groups.id, groupMessages.groupId))
            .where(eq(groupMessages.id, data.targetId));
          if (!row || row.group.closedAt)
            throw new NotFoundException('This message is unavailable.');
          const [member] = await tx
            .select()
            .from(groupMemberships)
            .where(
              and(
                eq(groupMemberships.groupId, row.message.groupId),
                eq(groupMemberships.accountId, actor),
              ),
            );
          if (!member) throw new NotFoundException('This message is unavailable.');
          targetGroupId = row.message.groupId;
          targetAccountId = row.message.senderId;
          evidence = { label: row.name + ' · ' + row.group.name, body: row.message.body };
        } else {
          const [row] = await tx
            .select({ message: directMessages, pair: connections, name: profiles.displayName })
            .from(directMessages)
            .innerJoin(connections, eq(connections.id, directMessages.connectionId))
            .innerJoin(profiles, eq(profiles.accountId, directMessages.senderId))
            .where(eq(directMessages.id, data.targetId));
          if (
            !row ||
            ![row.pair.accountA, row.pair.accountB].includes(actor) ||
            row.pair.generation !== row.message.generation
          )
            throw new NotFoundException('This message is unavailable.');
          const [viewer] = await tx.select().from(profiles).where(eq(profiles.accountId, actor));
          if (!viewer || (ageInYears(viewer.birthDate) ?? 0) < 18)
            throw new ForbiddenException('This message is unavailable.');
          parentConnectionId = row.pair.id;
          targetAccountId = row.message.senderId;
          evidence = { label: row.name + ' · Direct message', body: row.message.body };
        }
        if (targetAccountId === actor)
          throw new BadRequestException('You cannot report your own content.');
        const [duplicate] = await tx
          .select()
          .from(reports)
          .where(
            and(
              eq(reports.reporterId, actor),
              eq(reports.type, data.type),
              eq(reports.targetId, data.targetId),
              eq(reports.status, 'open'),
            ),
          );
        if (duplicate) return { id: duplicate.id };
        const [recent] = await tx
          .select({ count: sql<number>`count(*)::int` })
          .from(reports)
          .where(
            and(
              eq(reports.reporterId, actor),
              gt(reports.createdAt, new Date(Date.now() - 86400_000)),
            ),
          );
        if ((recent?.count ?? 0) >= 20)
          throw new HttpException(
            'You can send up to 20 reports in 24 hours. Please try later.',
            429,
          );
        const [saved] = await tx
          .insert(reports)
          .values({
            ...data,
            reporterId: actor,
            targetAccountId,
            targetGroupId,
            parentConnectionId,
            evidence,
          })
          .returning({ id: reports.id });
        if (!saved) throw new Error('Report save failed');
        return saved;
      });
    });
  }
  async list(actor: string, input: unknown) {
    return this.safe(() =>
      this.database.db.transaction(async (tx) => {
        await this.admin(actor, tx);
        const parsed = z
          .object({
            status: z.enum(['open', 'resolved', 'dismissed']).default('open'),
            cursor: z.string().max(350).optional(),
          })
          .safeParse(input);
        if (!parsed.success) throw new BadRequestException('Check report filters.');
        const f = parsed.data,
          where = [eq(reports.status, f.status), gt(reports.createdAt, reportRetentionCutoff())];
        if (f.cursor) {
          let c;
          try {
            c = z
              .object({ at: z.iso.datetime(), id: z.uuid(), status: z.string() })
              .parse(JSON.parse(Buffer.from(f.cursor, 'base64url').toString('utf8')));
          } catch {
            throw new BadRequestException('Invalid report cursor.');
          }
          if (c.status !== f.status)
            throw new BadRequestException('Report filters changed. Refresh the queue.');
          where.push(
            or(
              lt(reports.createdAt, new Date(c.at)),
              and(eq(reports.createdAt, new Date(c.at)), lt(reports.id, c.id)),
            )!,
          );
        }
        const rows = await tx
          .select()
          .from(reports)
          .where(and(...where))
          .orderBy(desc(reports.createdAt), desc(reports.id))
          .limit(26);
        const page = rows.slice(0, 25);
        const events = page.length
          ? await tx
              .select()
              .from(moderationEvents)
              .where(
                inArray(
                  moderationEvents.reportId,
                  page.map((r) => r.id),
                ),
              )
              .orderBy(desc(moderationEvents.createdAt), desc(moderationEvents.id))
          : [];
        return {
          reports: page.map((r) =>
            moderationReportSchema.parse({
              ...r,
              createdAt: r.createdAt.toISOString(),
              actions: this.actions(
                r,
                events.filter((e) => e.reportId === r.id).map((e) => e.action),
              ),
              history: events
                .filter((e) => e.reportId === r.id)
                .map((e) => ({
                  action: e.action,
                  note: e.note,
                  createdAt: e.createdAt.toISOString(),
                })),
            }),
          ),
          nextCursor:
            rows.length > 25
              ? Buffer.from(
                  JSON.stringify({
                    id: page.at(-1)!.id,
                    at: page.at(-1)!.createdAt.toISOString(),
                    status: f.status,
                  }),
                ).toString('base64url')
              : null,
        };
      }),
    );
  }
  private actions(r: typeof reports.$inferSelect, history: string[] = []): ModerationAction[] {
    if (r.status === 'dismissed') return [];
    if (r.status === 'open')
      return [
        'dismiss',
        ...(r.type.includes('message') &&
        r.targetAccountId &&
        (r.targetGroupId || r.parentConnectionId)
          ? ['hide_message' as const]
          : []),
        ...(r.type === 'group' && r.targetGroupId ? ['close_group' as const] : []),
        ...(r.targetAccountId ? ['suspend_account' as const] : []),
      ];
    if (history.some((a) => ['restore_message', 'reopen_group', 'restore_account'].includes(a)))
      return [];
    if (
      history.includes('hide_message') &&
      r.targetAccountId &&
      (r.targetGroupId || r.parentConnectionId)
    )
      return ['restore_message'];
    if (history.includes('close_group') && r.targetGroupId) return ['reopen_group'];
    if (history.includes('suspend_account') && r.targetAccountId) return ['restore_account'];
    return [];
  }
  async review(actor: string, id: string, input: unknown) {
    return this.safe(() =>
      this.database.db.transaction(async (tx) => {
        await this.admin(actor, tx);
        const parsed = reviewInputSchema.safeParse(input);
        if (!parsed.success)
          throw new BadRequestException(
            'Choose an action and add a review note (5–1000 characters).',
          );
        const { action, note } = parsed.data;
        // Match account deletion's account-before-resource lock order.
        const [candidate] = await tx
          .select({ accountId: reports.targetAccountId })
          .from(reports)
          .where(eq(reports.id, id));
        if (candidate?.accountId && candidate.accountId !== actor)
          await tx
            .select({ id: accounts.id })
            .from(accounts)
            .where(eq(accounts.id, candidate.accountId))
            .for('no key update');
        const [r] = await tx.select().from(reports).where(eq(reports.id, id)).for('update');
        if (!r || r.createdAt <= reportRetentionCutoff())
          throw new NotFoundException('Report not found.');
        const history = await tx
          .select({ action: moderationEvents.action })
          .from(moderationEvents)
          .where(eq(moderationEvents.reportId, id));
        if (
          !this.actions(
            r,
            history.map((e) => e.action),
          ).includes(action)
        )
          throw new ConflictException('This report changed. Refresh before reviewing.');
        if (action === 'suspend_account' || action === 'restore_account') {
          if (!r.targetAccountId || r.targetAccountId === actor)
            throw new BadRequestException('Choose another account.');
          const [role] = await tx
            .select()
            .from(moderatorAccounts)
            .where(eq(moderatorAccounts.accountId, r.targetAccountId));
          if (role)
            throw new ForbiddenException(
              'Moderator accounts require a separate administrative review.',
            );
          await tx
            .update(accounts)
            .set({ suspendedAt: action === 'suspend_account' ? new Date() : null })
            .where(eq(accounts.id, r.targetAccountId));
          if (action === 'suspend_account')
            await tx.delete(sessions).where(eq(sessions.accountId, r.targetAccountId));
        } else if (action === 'close_group' || action === 'reopen_group') {
          if (!r.targetGroupId) throw new NotFoundException('Group no longer exists.');
          await tx
            .update(groups)
            .set({ closedAt: action === 'close_group' ? new Date() : null })
            .where(eq(groups.id, r.targetGroupId));
        } else if (action === 'hide_message' || action === 'restore_message') {
          const hiddenAt = action === 'hide_message' ? new Date() : null;
          if (r.type === 'group_message' && r.targetGroupId) {
            await tx
              .select({ id: groups.id })
              .from(groups)
              .where(eq(groups.id, r.targetGroupId))
              .for('update');
            const rows = await tx
              .update(groupMessages)
              .set({ hiddenAt })
              .where(eq(groupMessages.id, r.targetId))
              .returning({ id: groupMessages.id });
            if (!rows.length) throw new NotFoundException('Message no longer exists.');
            await tx
              .update(groups)
              .set({ chatRevision: sql`${groups.chatRevision}+1` })
              .where(eq(groups.id, r.targetGroupId));
          } else if (r.type === 'direct_message' && r.parentConnectionId) {
            await tx
              .select({ id: connections.id })
              .from(connections)
              .where(eq(connections.id, r.parentConnectionId))
              .for('update');
            const rows = await tx
              .update(directMessages)
              .set({ hiddenAt })
              .where(eq(directMessages.id, r.targetId))
              .returning({ id: directMessages.id });
            if (!rows.length) throw new NotFoundException('Message no longer exists.');
            await tx
              .update(connections)
              .set({ chatRevision: sql`${connections.chatRevision}+1` })
              .where(eq(connections.id, r.parentConnectionId));
          } else throw new NotFoundException('Message no longer exists.');
        }
        await tx
          .update(reports)
          .set({ status: action === 'dismiss' ? 'dismissed' : 'resolved' })
          .where(eq(reports.id, id));
        await tx.insert(moderationEvents).values({ reportId: id, actorId: actor, action, note });
        return { ok: true };
      }),
    );
  }
}
