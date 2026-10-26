import 'reflect-metadata';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { config } from 'dotenv';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { eq, inArray } from 'drizzle-orm';
import { peopleListSchema, connectionPageSchema, threadSchema } from '@aaspaas/contracts';
import { AppModule } from '../dist/app.module.js';
import { configureApp } from '../dist/bootstrap.js';
import { AuthRepository } from '../dist/auth/auth.repository.js';
import { DatabaseService } from '../dist/database/database.service.js';
import { accounts, profiles, connections, directMessages } from '../dist/database/schema.js';
import { hashToken, randomToken } from '../dist/auth/google.service.js';
config({ path: fileURLToPath(new URL('../../../.env', import.meta.url)), quiet: true });
const module = await Test.createTestingModule({ imports: [AppModule] }).compile();
const app = module.createNestApplication();
const origin = process.env.WEB_ORIGIN || 'http://localhost:5173';
configureApp(app, origin);
await app.listen(0, '127.0.0.1');
const database = app.get(DatabaseService),
  repository = app.get(AuthRepository);
const ids = [],
  locality = 'People smoke ' + randomUUID();
const http = () => request(app.getHttpServer());
async function account(changes = {}) {
  const token = randomToken(),
    csrf = randomToken();
  const id = await repository.establishSession(
    {
      subject: 'people-smoke-' + randomUUID(),
      email: 'private@example.invalid',
      displayName: 'Smoke Person',
    },
    hashToken(token),
    csrf,
    new Date(Date.now() + 600_000),
  );
  ids.push(id);
  const profile = {
    displayName: 'Smoke Person',
    locality,
    district: 'Bijnor',
    interests: ['Study'],
    birthDate: '2000-01-01',
    gender: 'male',
    connectionPreference: 'any',
    discoverable: true,
    connectionPurpose: 'Looking for a study partner for daily SSC practice.',
    ...changes,
  };
  await repository.saveProfile(id, profile);
  return {
    id,
    csrf,
    profile,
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
function read(path, user) {
  return http().get(path).set('Cookie', user.cookie);
}
async function roster(user, query = {}) {
  return peopleListSchema.parse(
    (
      await read('/api/people', user)
        .query({ locality, ...query })
        .expect(200)
    ).body,
  );
}
async function list(user) {
  const result = {};
  for (const section of ['incoming', 'outgoing', 'connected'])
    result[section] = connectionPageSchema.parse(
      (await read('/api/connections', user).query({ section }).expect(200)).body,
    ).items;
  return result;
}
try {
  const a = await account({ displayName: 'Smoke A', connectionPreference: 'female' }),
    b = await account({ displayName: 'Smoke B', gender: 'female', connectionPreference: 'male' }),
    outsider = await account({ interests: ['Sports'] }),
    minor = await account({
      birthDate: '2015-01-01',
      discoverable: false,
      connectionPreference: null,
    }),
    hidden = await account({ discoverable: false }),
    nonmatch = await account({ gender: 'female', connectionPreference: 'female' });
  await http().get('/api/people').expect(401);
  await read('/api/people', minor).expect(403);
  await read('/api/people', hidden).expect(403);
  await http()
    .post(`/api/people/${b.id}/request`)
    .set('Origin', origin)
    .set('Cookie', a.cookie)
    .expect(403);
  await http()
    .post(`/api/people/${b.id}/request`)
    .set('Origin', 'https://evil.example')
    .set('Cookie', a.cookie)
    .set('X-CSRF-Token', a.csrf)
    .expect(403);
  const page = await roster(a);
  assert.deepEqual(
    page.people.map((p) => p.id),
    [b.id],
  );
  assert.deepEqual(page.people[0].sharedInterests, ['Study']);
  for (const key of [
    'birthDate',
    'email',
    'connectionPreference',
    'googleSubject',
    'discoverable',
    'csrfToken',
  ])
    assert.equal(page.people[0][key], undefined);
  assert.equal((await roster(a, { q: '%' })).people.length, 0);
  await read('/api/people', a).query({ cursor: 'bad' }).expect(400);
  await write('post', `/api/people/${a.id}/request`, a).expect(400);
  await write('post', `/api/people/${minor.id}/request`, a).expect(403);
  await write('post', `/api/people/${hidden.id}/request`, a).expect(403);
  await write('post', `/api/people/${nonmatch.id}/request`, a).expect(403);
  await write('post', `/api/people/${outsider.id}/request`, a).expect(403);
  await Promise.all(
    Array.from({ length: 4 }, () => write('post', `/api/people/${b.id}/request`, a).expect(201)),
  );
  const pending = await list(b),
    pairId = pending.incoming[0].connectionId;
  assert.equal(pending.incoming.length, 1);
  assert.equal((await list(a)).outgoing.length, 1);
  await write('post', `/api/people/${a.id}/request`, b).expect(409);
  await read(`/api/connections/${pairId}/messages`, a).expect(403);
  await write('put', `/api/connections/${pairId}/accept`, a).expect(403);
  await write('put', `/api/connections/${pairId}/accept`, outsider).expect(404);
  await Promise.all(
    Array.from({ length: 3 }, () =>
      write('put', `/api/connections/${pairId}/accept`, b).expect(200),
    ),
  );
  const empty = threadSchema.parse(
    (await read(`/api/connections/${pairId}/messages`, a).expect(200)).body,
  );
  assert.equal(empty.generation, 1);
  assert.equal(empty.messages.length, 0);
  assert.equal((await list(a)).connected.length, 1);
  await read(`/api/connections/${pairId}/messages`, outsider).expect(404);
  const message = {
    generation: 1,
    clientMessageId: randomUUID(),
    body: 'Hello! SSC practice at 6?',
  };
  const sends = await Promise.all(
    Array.from({ length: 4 }, () =>
      write('post', `/api/connections/${pairId}/messages`, a).send(message).expect(201),
    ),
  );
  assert.equal(new Set(sends.map((r) => r.body.id)).size, 1);
  await write('post', `/api/connections/${pairId}/messages`, a)
    .send({ ...message, body: 'Different message' })
    .expect(409);
  await write('post', `/api/connections/${pairId}/messages`, a)
    .send({ ...message, generation: 2, clientMessageId: randomUUID() })
    .expect(409);
  await write('post', `/api/connections/${pairId}/messages`, a)
    .send({ ...message, body: '\u0000' })
    .expect(400);
  const parallel = await Promise.all(
    Array.from({ length: 6 }, (_, i) =>
      write('post', `/api/connections/${pairId}/messages`, i % 2 ? a : b)
        .send({ generation: 1, clientMessageId: randomUUID(), body: `Practice ${i}` })
        .expect(201),
    ),
  );
  assert.equal(new Set(parallel.map((r) => r.body.sequence)).size, 6);
  const thread = threadSchema.parse(
    (await read(`/api/connections/${pairId}/messages`, b).expect(200)).body,
  );
  assert.equal(thread.messages.length, 7);
  assert.equal(thread.messages[0].mine, false);
  assert.deepEqual(
    thread.messages.map((m) => m.sequence),
    [1, 2, 3, 4, 5, 6, 7],
  );
  assert.equal(
    (
      await read(`/api/connections/${pairId}/messages`, b)
        .query({ generation: 1, after: 5 })
        .expect(200)
    ).body.messages.length,
    2,
  );
  assert.equal(
    (
      await read(`/api/connections/${pairId}/messages`, a)
        .query({ generation: 1, before: 4 })
        .expect(200)
    ).body.messages.length,
    3,
  );
  await repository.saveProfile(b.id, { ...b.profile, discoverable: false });
  assert.equal((await roster(a)).people.length, 0);
  await read(`/api/connections/${pairId}/messages`, a).expect(200);
  // Changing an adult profile to a younger DOB must revoke private chat immediately.
  await repository.saveProfile(b.id, {
    ...b.profile,
    birthDate: '2015-01-01',
    discoverable: false,
    connectionPreference: null,
  });
  await read(`/api/connections/${pairId}/messages`, a).expect(403);
  await write('post', `/api/connections/${pairId}/messages`, a)
    .send({ ...message, clientMessageId: randomUUID() })
    .expect(403);
  await repository.saveProfile(b.id, b.profile);
  const race = await Promise.all([
    write('put', `/api/people/${a.id}/block`, b),
    write('post', `/api/connections/${pairId}/messages`, a).send({
      ...message,
      clientMessageId: randomUUID(),
      body: 'Concurrent send',
    }),
  ]);
  assert.equal(race[0].status, 200);
  assert([201, 404].includes(race[1].status));
  await read(`/api/connections/${pairId}/messages`, a).expect(404);
  await write('post', `/api/connections/${pairId}/messages`, a)
    .send({ ...message, clientMessageId: randomUUID() })
    .expect(404);
  assert.equal((await roster(a)).people.length, 0);
  assert.equal((await read('/api/connections/blocked', b).expect(200)).body[0].id, a.id);
  await write('put', `/api/people/${b.id}/block`, a).expect(200);
  await write('delete', `/api/people/${a.id}/block`, b).expect(200);
  await read(`/api/connections/${pairId}/messages`, a).expect(404); // Other person's block remains.
  await write('delete', `/api/people/${b.id}/block`, a).expect(200);
  await read(`/api/connections/${pairId}/messages`, a).expect(403); // Unblock never restores acceptance.
  await write('post', `/api/people/${b.id}/request`, a).expect(409);
  await database.db
    .update(connections)
    .set({ updatedAt: new Date(Date.now() - 8 * 86400_000) })
    .where(eq(connections.id, pairId));
  await write('post', `/api/people/${b.id}/request`, a).expect(201);
  await write('put', `/api/connections/${pairId}/accept`, b).expect(200);
  const fresh = threadSchema.parse(
    (await read(`/api/connections/${pairId}/messages`, a).expect(200)).body,
  );
  assert.equal(fresh.generation, 2);
  assert.equal(fresh.messages.length, 0);
  await read(`/api/connections/${pairId}/messages`, a).query({ generation: 1 }).expect(409);
  await write('delete', `/api/connections/${pairId}`, a).expect(200);
  await read(`/api/connections/${pairId}/messages`, b).expect(403);
  // Decline and cancel are role-specific and do not silently create acceptance.
  const pendingA = await account(),
    pendingB = await account();
  await write('post', `/api/people/${pendingB.id}/request`, pendingA).expect(201);
  const pendingId = (await list(pendingB)).incoming[0].connectionId;
  await write('post', `/api/connections/${pendingId}/messages`, pendingA)
    .send({ generation: 1, clientMessageId: randomUUID(), body: 'Too early' })
    .expect(403);
  await write('post', `/api/connections/${pendingId}/decline`, pendingA).expect(403);
  await write('delete', `/api/connections/${pendingId}/request`, pendingB).expect(403);
  await write('post', `/api/connections/${pendingId}/decline`, pendingB).expect(201);
  await write('post', `/api/people/${pendingB.id}/request`, pendingA).expect(409);
  await database.db
    .update(connections)
    .set({ updatedAt: new Date(Date.now() - 8 * 86400_000) })
    .where(eq(connections.id, pendingId));
  await write('post', `/api/people/${pendingB.id}/request`, pendingA).expect(201);
  await write('delete', `/api/connections/${pendingId}/request`, pendingA).expect(200);
  await write('put', `/api/connections/${pendingId}/accept`, pendingB).expect(403);
  // Pagination is bounded and never skips rows even when creation dates match.
  await repository.saveProfile(a.id, { ...a.profile, connectionPreference: 'any' });
  const peers = [];
  for (let i = 0; i < 21; i++) peers.push(await account({ displayName: `Page ${i}` }));
  const first = await roster(a);
  assert.equal(first.people.length, 20);
  assert(first.nextCursor);
  const second = await roster(a, { cursor: first.nextCursor });
  assert.equal(
    new Set([...first.people, ...second.people].map((p) => p.id)).size,
    first.people.length + second.people.length,
  );
  assert.equal(second.nextCursor, null);
  // Rate limits are enforced from persistent rows, not a per-process counter.
  await database.db.insert(connections).values(
    peers.map((p, i) => ({
      accountA: a.id < p.id ? a.id : p.id,
      accountB: a.id < p.id ? p.id : a.id,
      requesterId: a.id,
      state: 'cancelled',
      requestedAt: new Date(),
      updatedAt: new Date(Date.now() - 8 * 86400_000),
      latestSequence: i,
    })),
  );
  // 21 fixtures + the original request; add nine distinct sent rows to reach the quota.
  const quotaPeers = [];
  for (let i = 0; i < 9; i++) quotaPeers.push(await account());
  await database.db.insert(connections).values(
    quotaPeers.map((p) => ({
      accountA: a.id < p.id ? a.id : p.id,
      accountB: a.id < p.id ? p.id : a.id,
      requesterId: a.id,
      state: 'cancelled',
      requestedAt: new Date(),
      updatedAt: new Date(Date.now() - 8 * 86400_000),
    })),
  );
  const over = await account();
  await write('post', `/api/people/${over.id}/request`, a).expect(429);
  // Message read pagination uses sequence, independent of client or wall-clock timestamps.
  await database.db
    .update(connections)
    .set({ state: 'accepted', generation: 3, latestSequence: 75 })
    .where(eq(connections.id, pairId));
  await database.db.insert(directMessages).values(
    Array.from({ length: 75 }, (_, i) => ({
      connectionId: pairId,
      generation: 3,
      sequence: i + 1,
      senderId: a.id,
      clientMessageId: randomUUID(),
      body: `History ${i}`,
    })),
  );
  const last50 = (await read(`/api/connections/${pairId}/messages`, b).expect(200)).body;
  assert.equal(last50.messages.length, 50);
  assert.equal(last50.messages[0].sequence, 26);
  assert.equal(last50.hasEarlier, true);
  const earlier = (
    await read(`/api/connections/${pairId}/messages`, b)
      .query({ before: 26, generation: 3 })
      .expect(200)
  ).body;
  assert.equal(earlier.messages.length, 25);
  assert.equal(earlier.hasEarlier, false);
  await write('post', `/api/connections/${pairId}/messages`, a)
    .send({ generation: 3, clientMessageId: randomUUID(), body: 'Over per-minute quota' })
    .expect(429);
  const saved = (
    await database.db.select().from(directMessages).where(eq(directMessages.connectionId, pairId))
  ).find((m) => m.generation === 3);
  await write('post', `/api/connections/${pairId}/messages`, a)
    .send({ generation: 3, clientMessageId: saved.clientMessageId, body: saved.body })
    .expect(201);
  // A real list larger than the previous 200-record cutoff, with identical timestamps.
  const scaleOwner = await account();
  const bulkAccounts = await database.db
    .insert(accounts)
    .values(
      Array.from({ length: 212 }, () => ({
        googleSubject: 'people-page-' + randomUUID(),
        email: 'private-page@example.invalid',
      })),
    )
    .returning({ id: accounts.id });
  ids.push(...bulkAccounts.map((p) => p.id));
  await database.db.insert(profiles).values(
    bulkAccounts.map((p, i) => ({
      accountId: p.id,
      displayName: `Page peer ${String(i).padStart(3, '0')}`,
      birthDate: i === 210 ? '2015-01-01' : '2000-01-01',
      locality,
      district: 'Bijnor',
      interests: ['Study'],
      discoverable: i !== 211,
      onboardedAt: new Date(),
      connectionPurpose: 'Looking for a local study partner.',
    })),
  );
  const tiedAt = new Date('2026-01-01T00:00:00.123Z');
  const pagePairs = await database.db
    .insert(connections)
    .values(
      bulkAccounts.map((p, i) => ({
        accountA: scaleOwner.id < p.id ? scaleOwner.id : p.id,
        accountB: scaleOwner.id < p.id ? p.id : scaleOwner.id,
        requesterId: i === 205 || i === 206 ? p.id : scaleOwner.id,
        state: (i >= 205 && i <= 208) || i === 211 ? 'pending' : 'accepted',
        generation: 1,
        blockedA: i === 209 && scaleOwner.id < p.id,
        blockedB: i === 209 && scaleOwner.id > p.id,
        updatedAt:
          i === 0
            ? new Date('2026-01-03T00:00:00.123Z')
            : i === 1
              ? new Date('2026-01-02T00:00:00.123Z')
              : tiedAt,
        latestSequence: i < 2 ? 1 : 0,
      })),
    )
    .returning();
  for (let i = 0; i < 2; i++) {
    const peer = bulkAccounts[i],
      pair = pagePairs.find((p) => p.accountA === peer.id || p.accountB === peer.id);
    await database.db.insert(directMessages).values({
      connectionId: pair.id,
      generation: 1,
      sequence: 1,
      senderId: i === 0 ? scaleOwner.id : peer.id,
      clientMessageId: randomUUID(),
      body: i === 0 ? 'Latest conversation preview' : 'Second latest preview',
      createdAt: pair.updatedAt,
    });
  }
  const fetchPage = async (query = {}) =>
    connectionPageSchema.parse(
      (
        await read('/api/connections', scaleOwner)
          .query({ section: 'connected', ...query })
          .expect(200)
      ).body,
    );
  const firstPage = await fetchPage();
  assert.equal(firstPage.items.length, 25);
  assert.deepEqual(firstPage.counts, { chats: 2, connected: 205, incoming: 2, outgoing: 2 });
  const seen = [...firstPage.items];
  let cursor = firstPage.nextCursor,
    pages = 1;
  while (cursor) {
    const page = await fetchPage({ cursor });
    assert(page.items.length <= 25);
    seen.push(...page.items);
    cursor = page.nextCursor;
    pages++;
    assert(pages < 20);
  }
  assert.equal(seen.length, 205);
  assert.equal(new Set(seen.map((p) => p.connectionId)).size, 205);
  assert.equal(pages, 9);
  const needle = seen.at(-1);
  await database.db
    .update(profiles)
    .set({
      displayName: 'Rare needle %_ partner',
      locality: 'Outlier village',
      interests: ['Sports'],
      discoverable: false,
    })
    .where(eq(profiles.accountId, needle.id));
  const searched = await fetchPage({ q: 'needle' });
  assert.equal(searched.items.length, 1);
  assert.equal(searched.items[0].id, needle.id);
  assert.equal((await fetchPage({ q: 'OUTLIER VILLAGE' })).items[0].id, needle.id);
  assert.equal((await fetchPage({ q: '%_' })).items[0].id, needle.id);
  assert.equal((await fetchPage({ interest: 'Sports' })).items[0].id, needle.id);
  assert.equal((await fetchPage({ q: 'Sports' })).items[0].id, needle.id);
  await read('/api/connections', scaleOwner)
    .query({ section: 'incoming', cursor: firstPage.nextCursor })
    .expect(400);
  await read('/api/connections', scaleOwner)
    .query({ section: 'connected', q: 'changed', cursor: firstPage.nextCursor })
    .expect(400);
  await read('/api/connections', scaleOwner).query({ cursor: 'not_json' }).expect(400);
  await read('/api/connections', scaleOwner).query({ section: 'unknown' }).expect(400);
  await read('/api/connections', minor).expect(403);
  await http().get('/api/connections').expect(401);
  const chatsPage = await fetchPage({ section: 'chats' });
  assert.equal(chatsPage.items.length, 2);
  assert.equal(chatsPage.items[0].lastMessage.body, 'Latest conversation preview');
  assert.equal(chatsPage.items[0].lastMessage.mine, true);
  assert.equal(chatsPage.items[1].lastMessage.mine, false);
  const pendingPage = await fetchPage({ section: 'incoming' });
  assert.equal(pendingPage.items.length, 2);
  assert(pendingPage.items.every((p) => p.lastMessage === null && p.status === 'incoming'));
  const stranger = (
    await read('/api/connections', outsider)
      .query({ section: 'connected', cursor: firstPage.nextCursor })
      .expect(200)
  ).body;
  assert.equal(stranger.items.length, 0);
  const raw = await read('/api/connections', scaleOwner)
    .query({ section: 'connected' })
    .expect(200);
  assert.equal(raw.headers['cache-control'], 'no-store');
  for (const item of raw.body.items)
    for (const field of [
      'birthDate',
      'email',
      'connectionPreference',
      'googleSubject',
      'blockedA',
      'blockedB',
      'requesterId',
    ])
      assert.equal(item[field], undefined);
  // Pending re-requests and reaccepted connections must not leak a previous generation preview.
  const historyPair = pagePairs.find(
    (p) => p.accountA === bulkAccounts[0].id || p.accountB === bulkAccounts[0].id,
  );
  await database.db
    .update(connections)
    .set({ state: 'pending', requesterId: scaleOwner.id })
    .where(eq(connections.id, historyPair.id));
  const noHistory = await fetchPage({ section: 'outgoing', q: 'Page peer 000' });
  assert.equal(noHistory.items[0].lastMessage, null);
  await database.db
    .update(connections)
    .set({ state: 'accepted', generation: 2, latestSequence: 0 })
    .where(eq(connections.id, historyPair.id));
  assert.equal((await fetchPage({ q: 'Page peer 000' })).items[0].lastMessage, null);
  assert.equal((await fetchPage({ section: 'chats' })).items.length, 1);
  // Specific interests rank exact matches first but preserve broad-category fallback.
  const topicTown = 'Topic town ' + randomUUID();
  const topicProfile = {
    locality: topicTown,
    connectionPurpose: 'Find a partner for evening practice.',
  };
  const topicOwner = await account({
    ...topicProfile,
    displayName: 'Topic Viewer',
    interests: ['Study', 'Learning'],
    specificInterests: ['ssc', 'coding'],
  });
  const both = await account({
    ...topicProfile,
    displayName: 'Two matches',
    interests: ['Study', 'Learning'],
    specificInterests: ['ssc', 'coding'],
  });
  const exact = [];
  for (let i = 0; i < 21; i++)
    exact.push(
      await account({ ...topicProfile, displayName: `Exact ${i}`, specificInterests: ['ssc'] }),
    );
  const coder = await account({
    ...topicProfile,
    displayName: 'Skill partner',
    interests: ['Learning'],
    specificInterests: ['coding'],
  });
  const different = await account({
    ...topicProfile,
    displayName: 'Other goal',
    specificInterests: ['upsc'],
  });
  const broad = await account({ ...topicProfile, displayName: 'Broad partner' });
  const english = await account({
    ...topicProfile,
    displayName: 'English partner',
    interests: ['Learning'],
    specificInterests: ['spoken-english'],
  });
  const hiddenTopic = await account({
    ...topicProfile,
    displayName: 'Hidden',
    specificInterests: ['ssc'],
    discoverable: false,
  });
  const youngTopic = await account({
    ...topicProfile,
    displayName: 'Younger',
    specificInterests: ['ssc'],
    birthDate: '2015-01-01',
    discoverable: false,
    connectionPreference: null,
  });
  const restrictedTopic = await account({
    ...topicProfile,
    displayName: 'Preferences',
    specificInterests: ['ssc'],
    gender: 'female',
    connectionPreference: 'female',
  });
  const blockedTopic = await account({
    ...topicProfile,
    displayName: 'Blocked',
    specificInterests: ['ssc'],
  });
  await write('put', `/api/people/${blockedTopic.id}/block`, topicOwner).expect(200);
  const topicPage = (query = {}) => roster(topicOwner, { locality: topicTown, ...query });
  const ranked = await topicPage();
  assert.equal(ranked.people[0].id, both.id);
  assert.deepEqual(ranked.people[0].sharedSpecificInterests, ['ssc', 'coding']);
  assert(ranked.nextCursor);
  const rankedNext = await topicPage({ cursor: ranked.nextCursor }),
    allRanked = [...ranked.people, ...rankedNext.people];
  assert.equal(allRanked.length, 26);
  assert.equal(new Set(allRanked.map((p) => p.id)).size, 26);
  assert(allRanked.some((p) => p.id === different.id));
  assert(allRanked.some((p) => p.id === broad.id));
  assert(
    allRanked.every(
      (p, i) =>
        i === 0 ||
        allRanked[i - 1].sharedSpecificInterests.length >= p.sharedSpecificInterests.length,
    ),
  );
  for (const excluded of [hiddenTopic, youngTopic, restrictedTopic, blockedTopic])
    assert(!allRanked.some((p) => p.id === excluded.id));
  const narrowed = await topicPage({ topic: 'ssc' });
  const narrowedNext = await topicPage({ topic: 'ssc', cursor: narrowed.nextCursor });
  assert.equal(narrowed.people.length + narrowedNext.people.length, 22);
  assert(
    [...narrowed.people, ...narrowedNext.people].every((p) => p.specificInterests.includes('ssc')),
  );
  const topicSearch = await topicPage({ q: 'SSC preparation' });
  assert.equal(topicSearch.people.length, 20);
  assert(topicSearch.nextCursor);
  assert.equal((await topicPage({ q: 'Spoken English' })).people[0].id, english.id);
  await read('/api/people', topicOwner)
    .query({ locality: topicTown, topic: 'ssc', interest: 'Fitness' })
    .expect(400);
  await read('/api/people', topicOwner).query({ topic: 'unknown' }).expect(400);
  await read('/api/people', topicOwner)
    .query({ locality: topicTown, topic: 'ssc', cursor: ranked.nextCursor })
    .expect(400);
  const hindiTopicSearch = await roster(topicOwner, { q: 'SSC की तैयारी', locality: topicTown });
  assert.equal(hindiTopicSearch.people.length, 20);
  // Topic-aware searches also cover the full accepted-connection list.
  await write('post', `/api/people/${coder.id}/request`, topicOwner).expect(201);
  const topicRequest = (await list(coder)).incoming.find((p) => p.id === topicOwner.id);
  await write('put', `/api/connections/${topicRequest.connectionId}/accept`, coder).expect(200);
  const topicConnection = (
    await read('/api/connections', topicOwner)
      .query({ section: 'connected', q: 'Coding' })
      .expect(200)
  ).body;
  assert.equal(topicConnection.items.length, 1);
  const hindiConnection = (
    await read('/api/connections', topicOwner)
      .query({ section: 'connected', q: 'कोडिंग' })
      .expect(200)
  ).body;
  assert.equal(hindiConnection.items[0].id, coder.id);
  assert.deepEqual(topicConnection.items[0].sharedSpecificInterests, ['coding']);
  // Legacy profile clients can omit the new field; category removal prunes stored children atomically.
  await repository.saveProfile(topicOwner.id, {
    displayName: 'Topic Viewer',
    locality: topicTown,
    district: 'Bijnor',
    interests: ['Learning'],
  });
  assert.deepEqual(
    (await read('/api/auth/session', topicOwner).expect(200)).body.user.specificInterests,
    ['coding'],
  );
  await read('/api/people', topicOwner)
    .query({ locality: topicTown, cursor: ranked.nextCursor })
    .expect(400);
  console.log(
    'People HTTP/PostgreSQL smoke passed: adult opt-in, bilateral preferences, shared interests, privacy, CSRF, request/accept authorization and concurrency, private messages and retries, ordered pagination, age-change revocation, block/send race, unblock isolation, reconnect history isolation request quota, 205-connection keyset pagination, global search/filters, counts, previews, specific-interest ranking/search/filtering, legacy fallback and cursor isolation. Fixtures removed.',
  );
} finally {
  try {
    if (ids.length) await database.db.delete(accounts).where(inArray(accounts.id, ids));
  } finally {
    await app.close();
  }
}
