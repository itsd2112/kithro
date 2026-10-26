import 'reflect-metadata';
import assert from 'node:assert/strict';
import { randomUUID, createHmac } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { config } from 'dotenv';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { eq, inArray } from 'drizzle-orm';
import { deletionPreviewSchema } from '@aaspaas/contracts';
import { AppModule } from '../dist/app.module.js';
import { configureApp } from '../dist/bootstrap.js';
import { AuthRepository } from '../dist/auth/auth.repository.js';
import { AccountDeletionService } from '../dist/auth/account-deletion.service.js';
import { GroupsService } from '../dist/groups/groups.service.js';
import { PeopleService } from '../dist/people/people.service.js';
import { ModerationService } from '../dist/moderation/moderation.service.js';
import { RetentionService } from '../dist/moderation/retention.service.js';
import { DatabaseService } from '../dist/database/database.service.js';
import * as schema from '../dist/database/schema.js';
import { hashToken, randomToken } from '../dist/auth/google.service.js';
config({ path: fileURLToPath(new URL('../../../.env', import.meta.url)), quiet: true });
const module = await Test.createTestingModule({ imports: [AppModule] }).compile();
const app = module.createNestApplication(),
  origin = process.env.WEB_ORIGIN || 'http://localhost:5173';
configureApp(app, origin);
await app.listen(0, '127.0.0.1');
const db = app.get(DatabaseService),
  repo = app.get(AuthRepository),
  groups = app.get(GroupsService),
  people = app.get(PeopleService),
  moderation = app.get(ModerationService),
  retention = app.get(RetentionService),
  ids = [],
  caseIds = [],
  tag = randomUUID();
const http = () => request(app.getHttpServer());
async function account(name, onboarded = true) {
  const token = randomToken(),
    csrf = randomToken(),
    identity = {
      subject: 'deletion-smoke-' + randomUUID(),
      email: 'qa@example.invalid',
      displayName: name,
    };
  const id = await repo.establishSession(
    identity,
    hashToken(token),
    csrf,
    new Date(Date.now() + 600_000),
  );
  ids.push(id);
  if (onboarded)
    await repo.saveProfile(id, {
      displayName: name,
      locality: tag,
      district: 'Bijnor',
      interests: ['Study'],
      birthDate: '2000-01-01',
      discoverable: true,
      connectionPurpose: 'Find local people to practise study questions.',
    });
  return { id, token, csrf, identity, cookie: `aaspaas_session=${token}` };
}
const preview = async (u) =>
  deletionPreviewSchema.parse(
    (await http().get('/api/auth/account/deletion').set('Cookie', u.cookie).expect(200)).body,
  );
const remove = (u, plan, extra = {}) =>
  http()
    .delete('/api/auth/account')
    .set('Origin', origin)
    .set('Cookie', u.cookie)
    .set('X-CSRF-Token', u.csrf)
    .send({ confirmation: 'DELETE', token: plan.token, ...extra });
const group = (u, name) =>
  groups.create(u.id, {
    requestId: randomUUID(),
    name,
    description: 'Deletion verification study community.',
    interest: 'Study',
    locality: tag,
    district: 'Bijnor',
  });
const send = (g, u, body) =>
  groups.sendMessage(g.id, u.id, { body, clientMessageId: randomUUID() });
async function report(u, type, targetId) {
  const r = await moderation.report(u.id, {
    requestId: randomUUID(),
    type,
    targetId,
    reason: 'harassment',
    details: 'QA reported content for retention checks.',
  });
  caseIds.push(r.id);
  return r.id;
}
try {
  const owner = await account('QA Deleting Owner'),
    peer = await account('QA Remaining Peer'),
    admin = await account('QA Remaining Moderator'),
    incomplete = await account('QA Unfinished Profile', false);
  await db.db
    .insert(schema.moderatorAccounts)
    .values([{ accountId: owner.id }, { accountId: admin.id }]);
  const owned = await group(owner, 'QA Owned Circle'),
    joined = await group(peer, 'QA Joined Circle');
  await groups.membership(owned.id, peer.id, true);
  await groups.membership(joined.id, owner.id, true);
  await groups.membership(joined.id, admin.id, true);
  await send(owned, owner, 'Owner message in owned group');
  await send(owned, peer, 'Peer message in owned group');
  const ownMessage = await send(joined, owner, 'Owner message in joined group');
  const peerMessage = await send(joined, peer, 'Peer text must survive');
  await people.request(owner.id, peer.id);
  const pair = (await people.list(peer.id, { section: 'incoming' })).items.find(
    (p) => p.id === owner.id,
  );
  await people.action(peer.id, pair.connectionId, 'accept');
  const generation = (await people.messages(owner.id, pair.connectionId, {})).generation;
  const dm = await people.send(owner.id, pair.connectionId, {
    body: 'Owner direct message',
    generation,
    clientMessageId: randomUUID(),
  });
  await people.send(peer.id, pair.connectionId, {
    body: 'Peer direct message',
    generation,
    clientMessageId: randomUUID(),
  });
  const personCase = await report(peer, 'person', owner.id);
  await report(peer, 'group', owned.id);
  const messageCase = await report(peer, 'group_message', ownMessage.id);
  await moderation.review(admin.id, messageCase, {
    action: 'hide_message',
    note: 'QA retained message moderation case.',
  });
  await report(peer, 'direct_message', dm.id);
  await db.db.insert(schema.moderationEvents).values({
    reportId: personCase,
    actorId: owner.id,
    action: 'dismiss',
    note: 'QA audit actor retention fixture.',
  });
  const secondToken = randomToken();
  await repo.establishSession(
    owner.identity,
    hashToken(secondToken),
    randomToken(),
    new Date(Date.now() + 600_000),
  );
  await http().get('/api/auth/account/deletion').expect(401);
  const initial = await preview(owner);
  assert.equal(initial.ownedGroups, 1);
  assert.equal(initial.joinedGroups, 1);
  assert.equal(initial.otherMembersAffected, 1);
  assert.equal(initial.groupMessages, 2);
  assert.equal(initial.connections, 1);
  for (const key of ['email', 'birthDate', 'accountId', 'groupIds', 'csrfToken'])
    assert.equal(initial[key], undefined);
  await http()
    .delete('/api/auth/account')
    .set('Origin', origin)
    .send({ confirmation: 'DELETE', token: initial.token })
    .expect(401);
  await http()
    .delete('/api/auth/account')
    .set('Origin', origin)
    .set('Cookie', owner.cookie)
    .send({ confirmation: 'DELETE', token: initial.token })
    .expect(403);
  await http()
    .delete('/api/auth/account')
    .set('Origin', 'https://evil.example')
    .set('Cookie', owner.cookie)
    .set('X-CSRF-Token', owner.csrf)
    .send({ confirmation: 'DELETE', token: initial.token })
    .expect(403);
  await remove(owner, initial, { confirmation: 'delete' }).expect(400);
  await remove(owner, initial, { token: initial.token + 'tampered' }).expect(400);
  const [encoded] = initial.token.split('.');
  await remove(owner, initial, { token: encoded + '.' + 'é'.repeat(43) }).expect(400);
  const sign = (payload) => {
    const data = Buffer.from(JSON.stringify(payload)).toString('base64url');
    return data + '.' + createHmac('sha256', owner.csrf).update(data).digest('base64url');
  };
  const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
  await remove(owner, initial, {
    token: sign({ ...payload, expiresAt: new Date(Date.now() - 1000).toISOString() }),
  }).expect(400);
  await remove(owner, initial, { token: sign({ ...payload, actor: peer.id }) }).expect(400);
  await remove(incomplete, initial).expect(400);
  assert(await repo.getSession(hashToken(owner.token)));
  await group(owner, 'QA Created After Preview');
  await remove(owner, initial).expect(409);
  assert.equal((await preview(owner)).ownedGroups, 2);
  const plan = await preview(owner);
  // Inject a failure after group deletion; the whole transaction must roll back.
  const failingDb = {
    db: {
      transaction: (work) =>
        db.db.transaction((tx) =>
          work(
            new Proxy(tx, {
              get(target, key) {
                if (key === 'delete')
                  return (table) => {
                    if (table === schema.accounts) throw new Error('Injected rollback');
                    return target.delete(table);
                  };
                const value = Reflect.get(target, key);
                return typeof value === 'function' ? value.bind(target) : value;
              },
            }),
          ),
        ),
    },
  };
  const failing = new AccountDeletionService(failingDb);
  await assert.rejects(
    failing.remove(owner.id, owner.csrf, { confirmation: 'DELETE', token: plan.token }),
    (e) => e.getStatus() === 503,
  );
  assert(await repo.getSession(hashToken(owner.token)));
  assert.equal((await groups.get(owned.id, owner.id)).members, 2);
  assert(
    (await groups.messages(joined.id, peer.id, {})).messages.some((m) => m.id === ownMessage.id),
  );
  const result = await remove(owner, plan, { accountId: peer.id, userId: admin.id }).expect(204);
  assert.equal(result.headers['cache-control'], 'no-store');
  assert(result.headers['set-cookie'].some((v) => v.startsWith('aaspaas_session=;')));
  for (const token of [owner.token, secondToken])
    assert.equal(await repo.getSession(hashToken(token)), null);
  assert.equal(
    (await http().get('/api/auth/session').set('Cookie', owner.cookie).expect(200)).body.user,
    null,
  );
  await remove(owner, plan).expect(401);
  for (const table of [schema.accounts, schema.profiles]) {
    const key = table === schema.accounts ? table.id : table.accountId;
    assert.equal((await db.db.select().from(table).where(eq(key, owner.id))).length, 0);
  }
  assert.equal(
    (
      await db.db
        .select()
        .from(schema.moderatorAccounts)
        .where(eq(schema.moderatorAccounts.accountId, owner.id))
    ).length,
    0,
  );
  assert.equal(
    (
      await db.db
        .select()
        .from(schema.groupMemberships)
        .where(eq(schema.groupMemberships.accountId, owner.id))
    ).length,
    0,
  );
  assert.equal(
    (
      await db.db
        .select()
        .from(schema.groupMessages)
        .where(eq(schema.groupMessages.senderId, owner.id))
    ).length,
    0,
  );
  assert.equal(
    (
      await db.db
        .select()
        .from(schema.directMessages)
        .where(eq(schema.directMessages.connectionId, pair.connectionId))
    ).length,
    0,
  );
  await assert.rejects(groups.get(owned.id, peer.id), (e) => e.getStatus() === 404);
  await assert.rejects(
    people.messages(peer.id, pair.connectionId, {}),
    (e) => e.getStatus() === 404,
  );
  const remaining = await groups.messages(joined.id, peer.id, {});
  assert.deepEqual(
    remaining.messages.map((m) => m.id),
    [peerMessage.id],
  );
  assert.equal(remaining.revision, 2);
  assert.equal((await groups.get(joined.id, peer.id)).members, 2);
  assert(await repo.getSession(hashToken(peer.token)));
  assert(await repo.getSession(hashToken(admin.token)));
  const retained = await db.db
    .select()
    .from(schema.reports)
    .where(inArray(schema.reports.id, caseIds));
  assert.equal(retained.length, 4);
  assert(retained.every((r) => r.targetAccountId === null));
  assert(retained.some((r) => r.evidence.body === 'Owner direct message'));
  const resolvedCases = await moderation.list(admin.id, { status: 'resolved' });
  assert.deepEqual(resolvedCases.reports.find((r) => r.id === messageCase).actions, []);
  assert.equal(
    (
      await db.db
        .select()
        .from(schema.moderationEvents)
        .where(eq(schema.moderationEvents.reportId, personCase))
    )[0].actorId,
    null,
  );
  const newToken = randomToken(),
    newId = await repo.establishSession(
      owner.identity,
      hashToken(newToken),
      randomToken(),
      new Date(Date.now() + 600_000),
    );
  ids.push(newId);
  assert.notEqual(newId, owner.id);
  assert.equal((await repo.getSession(hashToken(newToken))).user.onboarded, false);
  // Incomplete profiles can delete their own account; an injected account ID cannot target another user.
  const unfinishedPlan = await preview(incomplete);
  await remove(incomplete, unfinishedPlan, { accountId: peer.id }).expect(204);
  assert(await repo.getSession(hashToken(peer.token)));
  // Concurrent deletions with cross-membership and authored messages acquire groups in the same order.
  const left = await account('QA Concurrent Left'),
    right = await account('QA Concurrent Right'),
    lg = await group(left, 'QA Concurrent Left Group'),
    rg = await group(right, 'QA Concurrent Right Group');
  await groups.membership(lg.id, right.id, true);
  await groups.membership(rg.id, left.id, true);
  await send(lg, right, 'Right in left group');
  await send(rg, left, 'Left in right group');
  const [lp, rp] = await Promise.all([preview(left), preview(right)]);
  await Promise.all([remove(left, lp).expect(204), remove(right, rp).expect(204)]);
  // Accepting a pending relationship cannot deadlock with profile/connection cascades.
  const accepting = await account('QA Delete During Acceptance');
  await people.request(accepting.id, peer.id);
  const pending = (await people.list(peer.id, { section: 'incoming' })).items.find(
    (p) => p.id === accepting.id,
  );
  const acceptingPlan = await preview(accepting);
  const acceptanceRace = await Promise.allSettled([
    people.action(peer.id, pending.connectionId, 'accept'),
    remove(accepting, acceptingPlan).expect(204),
  ]);
  assert.equal(acceptanceRace[1].status, 'fulfilled');
  if (acceptanceRace[0].status === 'rejected')
    assert([403, 404].includes(acceptanceRace[0].reason.getStatus()));
  // Retention work is restricted to isolated test IDs, so it never purges real cases during this smoke.
  const expired = [];
  for (let i = 0; i < 501; i++)
    expired.push({
      reporterId: peer.id,
      requestId: randomUUID(),
      type: 'person',
      targetId: admin.id,
      targetAccountId: admin.id,
      reason: 'spam',
      details: 'QA retention fixture',
      evidence: { label: 'Expired QA evidence' },
      createdAt: new Date(Date.now() - 91 * 86400_000),
    });
  const saved = await db.db
    .insert(schema.reports)
    .values(expired)
    .returning({ id: schema.reports.id });
  const expiredIds = saved.map((r) => r.id);
  caseIds.push(...expiredIds);
  await db.db.insert(schema.moderationEvents).values({
    reportId: expiredIds[0],
    actorId: admin.id,
    action: 'dismiss',
    note: 'Expired audit fixture.',
  });
  assert(!(await moderation.list(admin.id, {})).reports.some((r) => expiredIds.includes(r.id)));
  await assert.rejects(
    moderation.review(admin.id, expiredIds[0], { action: 'dismiss', note: 'Too old to review.' }),
    (e) => e.getStatus() === 404,
  );
  assert.equal(await retention.purge(expiredIds), 500);
  assert.equal(await retention.purge(expiredIds), 1);
  assert.equal(await retention.purge(expiredIds), 0);
  assert.equal(await retention.purge([]), 0);
  assert.equal(
    (
      await db.db
        .select()
        .from(schema.moderationEvents)
        .where(eq(schema.moderationEvents.reportId, expiredIds[0]))
    ).length,
    0,
  );
  assert.equal(
    (await db.db.select().from(schema.reports).where(eq(schema.reports.id, personCase))).length,
    1,
  );
  console.log(
    'Account deletion HTTP/PostgreSQL passed: exact Origin/CSRF, typed and expiring actor-bound confirmation, changed-group review, rollback, all-session revocation, owned-group/shared-message cleanup, surviving joined groups, moderation evidence retention, fresh signup, incomplete-profile deletion, concurrent cross-group deletions and bounded 90-day report/audit cleanup. QA fixtures removed.',
  );
} finally {
  try {
    if (caseIds.length)
      await db.db.delete(schema.reports).where(inArray(schema.reports.id, caseIds));
    if (ids.length) {
      await db.db.delete(schema.groups).where(inArray(schema.groups.ownerId, ids));
      await db.db.delete(schema.accounts).where(inArray(schema.accounts.id, ids));
    }
  } finally {
    await app.close();
  }
}
