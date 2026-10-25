import 'reflect-metadata';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { config } from 'dotenv';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { eq, inArray } from 'drizzle-orm';
import { groupSchema, groupListSchema } from '@aaspaas/contracts';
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
async function account(onboarded = true) {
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
    incomplete = await account(false);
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
    'Groups HTTP/PostgreSQL smoke passed: auth/profile/CSRF guards, atomic creator membership, idempotent and concurrent creation/join, privacy, owner leave protection, My groups, filters, literal wildcard search, cursor pagination and daily quota. Fixtures removed afterward.',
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
