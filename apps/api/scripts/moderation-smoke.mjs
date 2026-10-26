import 'reflect-metadata';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { config } from 'dotenv';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { eq, inArray } from 'drizzle-orm';
import { moderationPageSchema } from '@aaspaas/contracts';
import { AppModule } from '../dist/app.module.js';
import { configureApp } from '../dist/bootstrap.js';
import { AuthRepository } from '../dist/auth/auth.repository.js';
import { DatabaseService } from '../dist/database/database.service.js';
import {
  accounts,
  groups,
  reports,
  moderatorAccounts,
  moderationEvents,
} from '../dist/database/schema.js';
import { hashToken, randomToken } from '../dist/auth/google.service.js';
config({ path: fileURLToPath(new URL('../../../.env', import.meta.url)), quiet: true });
const module = await Test.createTestingModule({ imports: [AppModule] }).compile();
const app = module.createNestApplication(),
  origin = process.env.WEB_ORIGIN || 'http://localhost:5173';
configureApp(app, origin);
await app.listen(0, '127.0.0.1');
const db = app.get(DatabaseService),
  repo = app.get(AuthRepository),
  ids = [],
  reportIds = [],
  tag = randomUUID();
const http = () => request(app.getHttpServer());
async function account(name, onboarded = true, birthDate = '2000-01-01') {
  const token = randomToken(),
    csrf = randomToken(),
    subject = 'moderation-smoke-' + randomUUID();
  const identity = { subject, email: 'qa@example.invalid', displayName: name };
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
      birthDate,
      discoverable: birthDate === '2000-01-01',
      connectionPurpose: 'Find a local study partner for practice.',
    });
  return { id, token, csrf, identity, cookie: `aaspaas_session=${token}` };
}
const write = (path, user, body) =>
  http()
    .post(path)
    .set('Origin', origin)
    .set('Cookie', user.cookie)
    .set('X-CSRF-Token', user.csrf)
    .send(body);
const read = (path, user, query = {}) => http().get(path).set('Cookie', user.cookie).query(query);
const member = (id, user) =>
  http()
    .put(`/api/groups/${id}/membership`)
    .set('Origin', origin)
    .set('Cookie', user.cookie)
    .set('X-CSRF-Token', user.csrf);
const input = (type, targetId) => ({
  requestId: randomUUID(),
  type,
  targetId,
  reason: 'harassment',
  details: 'Please review this concern.',
});
async function report(user, value) {
  const r = await write('/api/reports', user, value).expect(201);
  reportIds.push(r.body.id);
  assert.deepEqual(Object.keys(r.body), ['id']);
  return r.body.id;
}
try {
  const reporter = await account('QA Reporter'),
    target = await account('QA Target'),
    admin = await account('QA Moderator'),
    outsider = await account('QA Outsider'),
    incomplete = await account('QA Incomplete', false),
    minor = await account('QA Younger Member', true, '2015-01-01');
  await db.db.insert(moderatorAccounts).values({ accountId: admin.id });
  assert.equal(
    (await read('/api/moderation/access', reporter).expect(200)).body.canModerate,
    false,
  );
  assert.equal((await read('/api/moderation/access', admin).expect(200)).body.canModerate, true);
  await http().get('/api/moderation/reports').expect(401);
  await read('/api/moderation/reports', reporter).expect(403);
  await http()
    .post('/api/reports')
    .set('Origin', origin)
    .send(input('person', target.id))
    .expect(401);
  await write('/api/reports', incomplete, input('person', target.id)).expect(403);
  await http()
    .post('/api/reports')
    .set('Origin', origin)
    .set('Cookie', reporter.cookie)
    .send(input('person', target.id))
    .expect(403);
  await http()
    .post('/api/reports')
    .set('Origin', 'https://evil.example')
    .set('Cookie', reporter.cookie)
    .set('X-CSRF-Token', reporter.csrf)
    .send(input('person', target.id))
    .expect(403);
  await write('/api/reports', reporter, {
    ...input('person', target.id),
    details: 'x'.repeat(1001),
  }).expect(400);
  await write('/api/reports', reporter, input('person', reporter.id)).expect(404);
  await write('/api/reports', minor, input('person', target.id)).expect(403);
  await write('/api/reports', reporter, input('person', randomUUID())).expect(404);
  const personInput = input('person', target.id),
    personId = await report(reporter, { ...personInput, canModerate: true, reporterId: admin.id });
  assert.equal(await report(reporter, personInput), personId);
  await write('/api/reports', reporter, { ...personInput, reason: 'spam' }).expect(409);
  const concurrent = await Promise.all(
    Array.from({ length: 5 }, () =>
      write('/api/reports', reporter, input('person', target.id)).expect(201),
    ),
  );
  assert(concurrent.every((r) => r.body.id === personId));
  await write(`/api/moderation/reports/${personId}/review`, reporter, {
    action: 'suspend_account',
    note: 'Forged privilege request',
    canModerate: true,
  }).expect(403);
  await write(`/api/moderation/reports/${personId}/review`, admin, {
    action: 'suspend_account',
    note: 'no',
  }).expect(400);
  const created = await write('/api/groups', target, {
      requestId: randomUUID(),
      name: 'QA Reported Group',
      description: 'Study questions together every evening.',
      interest: 'Study',
      locality: tag,
      district: 'Bijnor',
    }).expect(201),
    group = created.body;
  await member(group.id, reporter).expect(200);
  await member(group.id, minor).expect(403);
  const gm = (
    await write(`/api/groups/${group.id}/messages`, target, {
      clientMessageId: randomUUID(),
      body: 'Reported group text <script>plain text</script>',
    }).expect(201)
  ).body;
  await write('/api/reports', outsider, input('group_message', gm.id)).expect(404);
  await write('/api/reports', target, input('group_message', gm.id)).expect(400);
  await write('/api/reports', minor, input('group_message', gm.id)).expect(403);
  const gmId = await report(reporter, input('group_message', gm.id));
  const groupId = await report(reporter, input('group', group.id));
  const review = (id, action) =>
    write(`/api/moderation/reports/${id}/review`, admin, {
      action,
      note: 'Reviewed the submitted evidence.',
    });
  await review(gmId, 'hide_message').expect(201);
  let thread = (await read(`/api/groups/${group.id}/messages`, reporter).expect(200)).body;
  assert.equal(thread.messages[0].body, 'Message removed by moderation.');
  assert.equal(thread.revision, 1);
  await review(gmId, 'restore_message').expect(201);
  thread = (await read(`/api/groups/${group.id}/messages`, reporter).expect(200)).body;
  assert.equal(thread.messages[0].body, gm.body);
  assert.equal(thread.revision, 2);
  await review(groupId, 'close_group').expect(201);
  await http().get(`/api/groups/${group.id}`).expect(404);
  assert.equal(
    (await http().get('/api/groups').query({ locality: tag }).expect(200)).body.groups.length,
    0,
  );
  await member(group.id, outsider).expect(404);
  await read(`/api/groups/${group.id}/messages`, reporter).expect(404);
  await write(`/api/groups/${group.id}/messages`, target, {
    body: 'Closed',
    clientMessageId: randomUUID(),
  }).expect(404);
  await review(groupId, 'reopen_group').expect(201);
  await http().get(`/api/groups/${group.id}`).expect(200);
  const connection = (await write(`/api/people/${target.id}/request`, reporter, {}).expect(201))
    .body;
  // The connection action returns its pair ID.
  const list = (await read('/api/connections', target, { section: 'incoming' }).expect(200)).body;
  const pairId = list.items.find((p) => p.id === reporter.id)?.connectionId ?? connection.id;
  assert(pairId);
  await http()
    .put(`/api/connections/${pairId}/accept`)
    .set('Origin', origin)
    .set('Cookie', target.cookie)
    .set('X-CSRF-Token', target.csrf)
    .expect(200);
  const directThread = (await read(`/api/connections/${pairId}/messages`, target).expect(200)).body;
  const dm = (
    await write(`/api/connections/${pairId}/messages`, target, {
      body: 'Reported direct message',
      clientMessageId: randomUUID(),
      generation: directThread.generation,
    }).expect(201)
  ).body;
  await write('/api/reports', outsider, input('direct_message', dm.id)).expect(404);
  const dmId = await report(reporter, input('direct_message', dm.id));
  await review(dmId, 'hide_message').expect(201);
  const redacted = (await read(`/api/connections/${pairId}/messages`, reporter).expect(200)).body;
  assert.equal(redacted.messages[0].body, 'Message removed by moderation.');
  assert.equal(redacted.revision, 1);
  const preview = (
    await read('/api/connections', reporter, { section: 'chats' }).expect(200)
  ).body.items.find((p) => p.id === target.id);
  assert.equal(preview.lastMessage.body, 'Message removed by moderation.');
  await review(dmId, 'restore_message').expect(201);
  const queue = moderationPageSchema.parse(
    (await read('/api/moderation/reports', admin).expect(200)).body,
  );
  assert(queue.reports.some((r) => r.id === personId));
  for (const r of queue.reports)
    for (const key of ['reporterId', 'email', 'targetAccountId', 'requestId'])
      assert.equal(r[key], undefined);
  await review(personId, 'suspend_account').expect(201);
  assert.equal(await repo.getSession(hashToken(target.token)), null);
  await assert.rejects(
    repo.establishSession(
      target.identity,
      hashToken(randomToken()),
      randomToken(),
      new Date(Date.now() + 600_000),
    ),
  );
  await read('/api/groups/mine', target).expect(401);
  await read(`/api/connections/${pairId}/messages`, reporter).expect(403);
  assert(
    !(await read('/api/people', reporter, { locality: tag }).expect(200)).body.people.some(
      (p) => p.id === target.id,
    ),
  );
  await review(personId, 'restore_account').expect(201);
  assert.equal(
    await repo.getSession(hashToken(target.token)),
    null,
    'restoring does not resurrect revoked sessions',
  );
  const secondAdmin = await account('QA Second Moderator');
  await db.db.insert(moderatorAccounts).values({ accountId: secondAdmin.id });
  const moderatorReport = await report(reporter, input('person', secondAdmin.id));
  await review(moderatorReport, 'suspend_account').expect(403);
  await review(moderatorReport, 'dismiss').expect(201);
  await review(moderatorReport, 'hide_message').expect(409);
  const history = moderationPageSchema
    .parse((await read('/api/moderation/reports', admin, { status: 'resolved' }).expect(200)).body)
    .reports.find((r) => r.id === dmId);
  assert.equal(history.evidence.body, dm.body);
  assert.equal(history.history.length, 2);
  // Seed unique public groups for the persistent per-reporter quota and admin pagination.
  const groupIds = [];
  for (let i = 0; i < 25; i++) {
    const [g] = await db.db
      .insert(groups)
      .values({
        ownerId: target.id,
        requestId: randomUUID(),
        name: 'QA Quota ' + i,
        description: 'Report quota verification group.',
        interest: 'Study',
        locality: tag,
        district: 'Bijnor',
      })
      .returning({ id: groups.id });
    groupIds.push(g.id);
  }
  for (let i = 0; i < 20; i++) await report(outsider, input('group', groupIds[i]));
  await write('/api/reports', outsider, input('group', groupIds[20])).expect(429);
  await report(outsider, input('group', groupIds[0]));
  for (let i = 0; i < 10; i++) await report(reporter, input('group', groupIds[i]));
  const first = moderationPageSchema.parse(
    (await read('/api/moderation/reports', admin).expect(200)).body,
  );
  assert.equal(first.reports.length, 25);
  assert(first.nextCursor);
  // Other smoke suites or local users may have open reports too. Count only
  // this suite's fixtures while still exercising real global pagination.
  const all = [...first.reports];
  let cursor = first.nextCursor;
  for (let page = 0; cursor && page < 100; page++) {
    const next = moderationPageSchema.parse(
      (await read('/api/moderation/reports', admin, { cursor }).expect(200)).body,
    );
    all.push(...next.reports);
    cursor = next.nextCursor;
  }
  assert.equal(cursor, null);
  assert.equal(new Set(all.map((r) => r.id)).size, all.length);
  const fixtures = new Set(reportIds);
  assert.equal(all.filter((r) => fixtures.has(r.id)).length, 30);
  await read('/api/moderation/reports', admin, {
    status: 'resolved',
    cursor: first.nextCursor,
  }).expect(400);
  await read('/api/moderation/reports', admin, { cursor: 'invalid' }).expect(400);
  assert(
    (await db.db.select().from(moderationEvents).where(eq(moderationEvents.reportId, dmId)))
      .length === 2,
  );
  console.log(
    'Moderation HTTP/PostgreSQL passed: reporting access/privacy, reasons/limits, idempotency/deduplication, member/participant evidence, admin authorization, paginated queue, audit history, message hide/restore and revisions, preview redaction, group close/reopen, suspension/session revocation/restore and quota. QA fixtures removed.',
  );
} finally {
  try {
    if (reportIds.length) await db.db.delete(reports).where(inArray(reports.id, reportIds));
    if (ids.length) {
      await db.db.delete(groups).where(inArray(groups.ownerId, ids));
      await db.db.delete(accounts).where(inArray(accounts.id, ids));
    }
  } finally {
    await app.close();
  }
}
