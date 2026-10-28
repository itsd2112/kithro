import 'reflect-metadata';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { config } from 'dotenv';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { eq, inArray } from 'drizzle-orm';
import {
  groupSchema,
  groupListSchema,
  groupThreadSchema,
  groupMessageSchema,
} from '@aaspaas/contracts';
import { AppModule } from '../dist/app.module.js';
import { configureApp } from '../dist/bootstrap.js';
import { AuthRepository } from '../dist/auth/auth.repository.js';
import { DatabaseService } from '../dist/database/database.service.js';
import { accounts, groups, groupMemberships } from '../dist/database/schema.js';
import { hashToken, randomToken } from '../dist/auth/google.service.js';
config({ path: fileURLToPath(new URL('../../../.env', import.meta.url)), quiet: true });
const module = await Test.createTestingModule({ imports: [AppModule] }).compile();
const app = module.createNestApplication();
const origin = process.env.WEB_ORIGIN || 'http://localhost:5173';
configureApp(app, origin);
await app.listen(0, '127.0.0.1');
const database = app.get(DatabaseService),
  repository = app.get(AuthRepository);
const ids = [];
const tag = randomUUID();
const locality = 'Smoke town ' + tag;
const http = () => request(app.getHttpServer());
async function account(onboarded = true, birthDate = '2000-01-01') {
  const token = randomToken(),
    csrf = randomToken();
  const id = await repository.establishSession(
    {
      subject: 'groups-smoke-' + randomUUID(),
      email: 'smoke@example.invalid',
      displayName: 'Smoke Member',
    },
    hashToken(token),
    csrf,
    new Date(Date.now() + 600_000),
  );
  ids.push(id);
  if (onboarded)
    await repository.saveProfile(id, {
      displayName: 'Smoke Member',
      locality,
      district: 'Bijnor',
      interests: ['Study'],
      birthDate,
    });
  return {
    id,
    csrf,
    cookie: `${process.env.NODE_ENV === 'production' ? '__Host-' : ''}aaspaas_session=${token}`,
  };
}
function write(method, path, user) {
  const client = http();
  return client[method](path)
    .set('Origin', origin)
    .set('Cookie', user.cookie)
    .set('X-CSRF-Token', user.csrf);
}
try {
  const owner = await account(),
    member = await account(),
    incomplete = await account(false),
    missingAge = await account(true, null),
    minor = await account(true, '2015-01-01');
  // Recommendations use the authenticated profile and real groups, prioritizing the
  // same locality over the rest of the district without crossing district boundaries.
  const recommender = await account();
  const recommendationOwner = await account();
  const recommendationDistrict = `Rec district ${tag}`;
  const recommendationTown = `Rec town ${tag}`;
  await repository.saveProfile(recommender.id, {
    displayName: 'Recommendation Member',
    locality: recommendationTown,
    district: recommendationDistrict,
    interests: ['Study', 'Beauty & grooming'],
    birthDate: '2000-01-01',
  });
  const recommendations = () =>
    http().get('/api/groups/recommended').set('Cookie', recommender.cookie);
  await http().get('/api/groups/recommended').expect(401);
  await http().get('/api/groups/recommended').set('Cookie', incomplete.cookie).expect(403);
  assert.deepEqual((await recommendations().expect(200)).body.groups, []);
  const recIds = {};
  await database.db.transaction(async (tx) => {
    const fixtures = [
      ['town', recommendationTown, recommendationDistrict, 'Study', null],
      ['district1', 'Another town', recommendationDistrict, 'Beauty & grooming', null],
      ['district2', 'Another town', recommendationDistrict, 'Study', null],
      ['district3', 'Another town', recommendationDistrict, 'Study', null],
      ['wrong-interest', recommendationTown, recommendationDistrict, 'Fitness', null],
      ['wrong-district', recommendationTown, 'Different district', 'Study', null],
      ['closed', recommendationTown, recommendationDistrict, 'Study', new Date()],
      ['joined', recommendationTown, recommendationDistrict, 'Study', null],
    ];
    for (const [name, town, district, interest, closedAt] of fixtures) {
      const [record] = await tx
        .insert(groups)
        .values({
          ownerId: recommendationOwner.id,
          requestId: randomUUID(),
          name: `Recommendation ${name}`,
          description: 'A real local interest group.',
          locality: town,
          district,
          interest,
          closedAt,
        })
        .returning({ id: groups.id });
      recIds[name] = record.id;
      await tx
        .insert(groupMemberships)
        .values({ groupId: record.id, accountId: recommendationOwner.id });
    }
    await tx.insert(groupMemberships).values({ groupId: recIds.joined, accountId: recommender.id });
  });
  const recommended = groupListSchema.parse((await recommendations().expect(200)).body);
  assert.equal(recommended.groups.length, 3);
  assert.equal(recommended.nextCursor, null);
  assert.equal(recommended.groups[0].id, recIds.town);
  assert(
    recommended.groups.every(
      (item) =>
        item.district === recommendationDistrict && item.membership === null && item.members === 1,
    ),
  );
  assert(
    !recommended.groups.some((item) =>
      [recIds.joined, recIds.closed, recIds['wrong-interest'], recIds['wrong-district']].includes(
        item.id,
      ),
    ),
  );
  await write('put', `/api/groups/${recIds.town}/membership`, recommender).expect(200);
  const afterJoin = groupListSchema.parse((await recommendations().expect(200)).body);
  assert(!afterJoin.groups.some((item) => item.id === recIds.town));
  assert.equal(afterJoin.groups.length, 3);
  await repository.saveProfile(recommender.id, {
    displayName: 'Recommendation Member',
    locality: recommendationTown,
    district: `Empty district ${tag}`,
    interests: ['Study'],
    birthDate: '2000-01-01',
  });
  assert.deepEqual((await recommendations().expect(200)).body.groups, []);
  const input = {
    requestId: randomUUID(),
    name: 'Study % Practice',
    description: 'Study together and practise reasoning every evening.',
    interest: 'Study',
    locality,
    district: 'Bijnor',
  };
  await http().post('/api/groups').set('Origin', origin).send(input).expect(401);
  await http().get('/api/groups/mine').expect(401);
  await write('post', '/api/groups', incomplete).send(input).expect(403);
  await http()
    .post('/api/groups')
    .set('Origin', origin)
    .set('Cookie', owner.cookie)
    .send(input)
    .expect(403);
  await http()
    .post('/api/groups')
    .set('Origin', 'https://evil.example')
    .set('Cookie', owner.cookie)
    .set('X-CSRF-Token', owner.csrf)
    .send(input)
    .expect(403);
  await write('post', '/api/groups', owner)
    .send({ ...input, name: '<bad>' })
    .expect(400);
  const created = await write('post', '/api/groups', owner)
    .send({ ...input, ownerId: member.id, members: 999 })
    .expect(201);
  const group = groupSchema.parse(created.body);
  assert.equal(group.members, 1);
  assert.equal(group.membership, 'owner');
  for (const ineligible of [missingAge, minor]) {
    const session = await http()
      .get('/api/auth/session')
      .set('Cookie', ineligible.cookie)
      .expect(200);
    assert.equal(session.body.user.onboarded, false);
    await write('post', '/api/groups', ineligible)
      .send({ ...input, requestId: randomUUID() })
      .expect(403);
    await write('put', `/api/groups/${group.id}/membership`, ineligible).send({}).expect(403);
    await http().get('/api/groups/mine').set('Cookie', ineligible.cookie).expect(403);
    await http()
      .get(`/api/groups/${group.id}/messages`)
      .set('Cookie', ineligible.cookie)
      .expect(403);
    await write('post', `/api/groups/${group.id}/messages`, ineligible)
      .send({ clientMessageId: randomUUID(), body: 'Denied' })
      .expect(403);
    await http().get('/api/auth/account/deletion').set('Cookie', ineligible.cookie).expect(200);
  }

  const retry = await write('post', '/api/groups', owner).send(input).expect(201);
  assert.equal(retry.body.id, group.id);
  await write('post', '/api/groups', owner)
    .send({ ...input, name: 'Changed payload' })
    .expect(409);
  const concurrentInput = { ...input, requestId: randomUUID(), name: 'A second study circle' };
  const concurrent = await Promise.all(
    Array.from({ length: 5 }, () =>
      write('post', '/api/groups', owner).send(concurrentInput).expect(201),
    ),
  );
  assert.equal(new Set(concurrent.map((r) => r.body.id)).size, 1);
  const publicView = await http()
    .get('/api/groups/' + group.id)
    .expect(200);
  assert.equal(publicView.body.membership, null);
  for (const field of ['ownerId', 'email', 'birthDate', 'age', 'gender', 'requestId'])
    assert.equal(publicView.body[field], undefined);
  assert.equal(publicView.headers['cache-control'], 'no-store');
  const joins = await Promise.all(
    Array.from({ length: 8 }, () =>
      write('put', `/api/groups/${group.id}/membership`, member)
        .send({ accountId: owner.id })
        .expect(200),
    ),
  );
  assert(joins.every((r) => r.body.members === 2 && r.body.membership === 'member'));

  const outsider = await account();
  const threadPath = `/api/groups/${group.id}/messages`;
  const readChat = (user, query = {}) =>
    http().get(threadPath).set('Cookie', user.cookie).query(query);
  const sendChat = (user, body, clientMessageId = randomUUID()) =>
    write('post', threadPath, user).send({ body, clientMessageId });
  await http().get(threadPath).expect(401);
  await readChat(outsider).expect(403);
  await readChat(incomplete).expect(403);
  await sendChat(outsider, 'Not a member').expect(403);
  await http()
    .post(threadPath)
    .set('Origin', origin)
    .set('Cookie', member.cookie)
    .send({ body: 'Missing CSRF', clientMessageId: randomUUID() })
    .expect(403);
  await http()
    .post(threadPath)
    .set('Origin', 'https://evil.example')
    .set('Cookie', member.cookie)
    .set('X-CSRF-Token', member.csrf)
    .send({ body: 'Wrong origin', clientMessageId: randomUUID() })
    .expect(403);
  assert.deepEqual(groupThreadSchema.parse((await readChat(member).expect(200)).body), {
    messages: [],
    hasEarlier: false,
    latestSequence: 0,
    revision: 0,
  });
  await readChat(member, { after: 0 }).expect(200);
  await readChat(member, { before: 1, after: 0 }).expect(400);
  await readChat(member, { after: -1 }).expect(400);
  await readChat(member, { before: 'invalid' }).expect(400);
  for (const body of ['', '  ', 'x'.repeat(2001), 'bad\u0000text'])
    await sendChat(member, body).expect(400);
  const messageId = randomUUID();
  const text = 'नमस्ते दोस्तों!\n<script>alert("plain text")</script>';
  const attempts = await Promise.all(
    Array.from({ length: 5 }, () => sendChat(member, text, messageId).expect(201)),
  );
  assert.equal(new Set(attempts.map((r) => r.body.id)).size, 1);
  const firstMessage = groupMessageSchema.parse(attempts[0].body);
  assert.equal(firstMessage.body, text);
  assert.equal(firstMessage.sequence, 1);
  assert.equal(firstMessage.mine, true);
  assert.equal(firstMessage.senderName, 'Smoke Member');
  await sendChat(member, 'Changed retry', messageId).expect(409);
  const asOwner = await readChat(owner).expect(200);
  assert.equal(asOwner.body.messages[0].mine, false);
  assert.equal(asOwner.headers['cache-control'], 'no-store');
  for (const field of ['email', 'birthDate', 'gender', 'clientMessageId', 'groupId'])
    assert.equal(asOwner.body.messages[0][field], undefined);
  // Concurrent distinct messages receive a unique, monotonically ordered sequence.
  await Promise.all(
    Array.from({ length: 8 }, (_, i) => sendChat(owner, 'Concurrent ' + i).expect(201)),
  );
  for (let i = 0; i < 52; i++) await sendChat(owner, 'History ' + i).expect(201);
  await sendChat(owner, 'Over minute quota').expect(429);
  const latest = groupThreadSchema.parse((await readChat(member).expect(200)).body);
  assert.equal(latest.messages.length, 50);
  assert.equal(latest.hasEarlier, true);
  assert.equal(latest.latestSequence, 61);
  const older = groupThreadSchema.parse(
    (await readChat(member, { before: latest.messages[0].sequence }).expect(200)).body,
  );
  assert.equal(older.messages.length, 11);
  assert.equal(older.hasEarlier, false);
  const allMessages = [...older.messages, ...latest.messages];
  assert.deepEqual(
    allMessages.map((m) => m.sequence),
    Array.from({ length: 61 }, (_, i) => i + 1),
  );
  const catchup1 = groupThreadSchema.parse((await readChat(member, { after: 0 }).expect(200)).body);
  const catchup2 = groupThreadSchema.parse(
    (await readChat(member, { after: catchup1.messages.at(-1).sequence }).expect(200)).body,
  );
  assert.equal(catchup1.messages.length, 50);
  assert.equal(catchup2.messages.length, 11);
  assert.equal((await readChat(member, { after: 61 }).expect(200)).body.messages.length, 0);
  const otherGroupPath = `/api/groups/${concurrent[0].body.id}/messages`;
  await http().get(otherGroupPath).set('Cookie', member.cookie).expect(403);
  assert.equal(
    (await http().get(otherGroupPath).set('Cookie', owner.cookie).expect(200)).body.messages.length,
    0,
  );
  const mine = await http().get('/api/groups/mine').set('Cookie', member.cookie).expect(200);
  assert.equal(mine.body.groups.length, 1);
  assert.equal(mine.body.groups[0].id, group.id);
  await write('delete', `/api/groups/${group.id}/membership`, owner).expect(409);
  const left = await write('delete', `/api/groups/${group.id}/membership`, member).expect(200);
  assert.equal(left.body.members, 1);
  assert.equal(left.body.membership, null);
  await write('delete', `/api/groups/${group.id}/membership`, member).expect(200);
  assert.equal(
    (await http().get('/api/groups/mine').set('Cookie', member.cookie).expect(200)).body.groups
      .length,
    0,
  );

  await readChat(member).expect(403);
  await sendChat(member, 'After leaving').expect(403);
  await sendChat(member, text, messageId).expect(403);
  await write('put', `/api/groups/${group.id}/membership`, member).expect(200);
  assert.equal((await readChat(member).expect(200)).body.messages.length, 50);
  // Leave and send serialize on the group row; after leave completes, access is denied.
  const race = await Promise.all([
    sendChat(member, 'Race with leaving'),
    write('delete', `/api/groups/${group.id}/membership`, member).expect(200),
  ]);
  assert([201, 403].includes(race[0].status));
  await readChat(member).expect(403);
  await sendChat(member, 'Still left').expect(403);
  await write('put', `/api/groups/${randomUUID()}/membership`, member).expect(404);
  await http().get('/api/groups/not-a-uuid').expect(400);
  const literal = await http().get('/api/groups').query({ locality, q: '%' }).expect(200);
  assert.equal(literal.body.groups.length, 1);
  assert.equal(literal.body.groups[0].id, group.id);
  assert.equal(
    (await http().get('/api/groups').query({ locality, q: '_' }).expect(200)).body.groups.length,
    0,
  );
  const caseFilter = await http()
    .get('/api/groups')
    .query({ locality: locality.toUpperCase(), district: 'bijnor', interest: 'Study' })
    .expect(200);
  assert.equal(caseFilter.body.groups.length, 2);
  await http().get('/api/groups').query({ cursor: 'invalid' }).expect(400);
  // Seed isolated fixtures directly to exercise bounded pagination and the creation quota.
  await database.db.transaction(async (tx) => {
    for (let i = 0; i < 21; i++) {
      const [g] = await tx
        .insert(groups)
        .values({
          ...input,
          requestId: randomUUID(),
          name: `Pagination fixture ${i}`,
          ownerId: owner.id,
          createdAt: new Date('2026-01-01T00:00:00.123Z'),
        })
        .returning({ id: groups.id });
      await tx.insert(groupMemberships).values({ groupId: g.id, accountId: owner.id });
    }
  });
  const page1 = groupListSchema.parse(
    (await http().get('/api/groups').query({ locality }).expect(200)).body,
  );
  assert.equal(page1.groups.length, 20);
  assert(page1.nextCursor);
  const page2 = groupListSchema.parse(
    (await http().get('/api/groups').query({ locality, cursor: page1.nextCursor }).expect(200))
      .body,
  );
  assert.equal(page2.groups.length, 3);
  assert.equal(page2.nextCursor, null);
  assert.equal(new Set([...page1.groups, ...page2.groups].map((g) => g.id)).size, 23);
  // The first two groups were created now; make the isolated pagination fixtures
  // recent as well to test the persistent, serialized daily quota.
  await database.db
    .update(groups)
    .set({ createdAt: new Date() })
    .where(eq(groups.ownerId, owner.id));
  await write('post', '/api/groups', owner)
    .send({ ...input, requestId: randomUUID(), name: 'Over quota' })
    .expect(429);
  await write('post', '/api/groups', owner).send(input).expect(201);
  console.log(
    'Groups HTTP/PostgreSQL smoke passed: auth/profile/CSRF guards, atomic creator membership, idempotent and concurrent creation/join, privacy, owner leave protection, My groups, filters, literal wildcard search, cursor pagination, daily quota, member-only group chat, Origin/CSRF, idempotency, ordered history/catch-up, message quota and leave revocation. Fixtures removed afterward.',
  );
} finally {
  try {
    if (ids.length) {
      await database.db.delete(groups).where(inArray(groups.ownerId, ids));
      await database.db.delete(accounts).where(inArray(accounts.id, ids));
    }
  } finally {
    await app.close();
  }
}
