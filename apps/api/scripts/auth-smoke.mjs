import 'reflect-metadata';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { config } from 'dotenv';
import { ConfigService } from '@nestjs/config';
import { eq, inArray } from 'drizzle-orm';
import { profileInputSchema, ageInYears } from '@aaspaas/contracts';
import { validateEnvironment } from '../dist/config/environment.js';
import { DatabaseService } from '../dist/database/database.service.js';
import { accounts, oauthTransactions, sessions } from '../dist/database/schema.js';
import { AuthRepository } from '../dist/auth/auth.repository.js';
import { AuthService } from '../dist/auth/auth.service.js';
import { hashToken, randomToken } from '../dist/auth/google.service.js';

config({ path: fileURLToPath(new URL('../../../.env', import.meta.url)), quiet: true });
const environment = validateEnvironment(process.env);
const database = new DatabaseService(new ConfigService(environment));
const repository = new AuthRepository(database);
const subject = `auth-smoke-${randomUUID()}`;
const identity = { subject, email: 'smoke@example.invalid', displayName: 'Smoke Member' };
const google = {
  configured: true,
  authorizationUrl: (state) => `https://accounts.google.com/?state=${state}`,
  exchange: async () => identity,
};
const service = new AuthService(google, repository);
const stateHashes = [];
async function start() {
  const login = await service.startLogin('local-auth-smoke');
  const state = new URL(login.url).searchParams.get('state');
  assert(state);
  stateHashes.push(hashToken(state));
  return { ...login, state };
}
try {
  const login = await start();
  const [stored] = await database.db
    .select()
    .from(oauthTransactions)
    .where(eq(oauthTransactions.stateHash, hashToken(login.state)));
  assert.equal(stored.browserHash, hashToken(login.browser));
  assert.notEqual(stored.browserHash, login.browser);
  await assert.rejects(service.finishLogin(login.state, 'code', randomToken()));
  const token = await service.finishLogin(login.state, 'code', login.browser);
  await assert.rejects(service.finishLogin(login.state, 'code', login.browser));
  let snapshot = await service.session(token);
  assert(snapshot);
  assert.equal(snapshot.user.onboarded, false);
  const [storedSession] = await database.db
    .select()
    .from(sessions)
    .where(eq(sessions.tokenHash, hashToken(token)));
  assert.equal(storedSession.tokenHash.length, 64);
  assert.notEqual(storedSession.tokenHash, token);
  await repository.saveProfile(
    snapshot.user.id,
    profileInputSchema.parse({
      displayName: 'Neha Singh',
      locality: 'एक छोटा गाँव',
      district: 'Bijnor',
      interests: ['Study', 'Sports'],
      birthDate: '2000-05-15',
      gender: 'female',
    }),
  );
  snapshot = await service.session(token);
  assert.equal(snapshot.user.locality, 'एक छोटा गाँव');
  assert.equal(snapshot.user.birthDate, '2000-05-15');
  assert.equal(snapshot.user.gender, 'female');
  assert.equal(snapshot.user.age, ageInYears('2000-05-15'));
  await repository.saveProfile(
    snapshot.user.id,
    profileInputSchema.parse({
      displayName: 'Neha Singh',
      locality: 'एक छोटा गाँव',
      district: 'Bijnor',
      interests: ['Study'],
      birthDate: null,
      gender: null,
    }),
  );
  assert.equal((await service.session(token)).user.birthDate, null);
  assert.equal((await service.session(token)).user.age, null);
  assert.equal((await service.session(token)).user.onboarded, false);
  assert.equal((await service.session(token)).user.gender, null);
  assert.equal(snapshot.user.onboarded, true);
  const baseProfile = {
    displayName: 'Neha Singh',
    locality: 'एक छोटा गाँव',
    district: 'Bijnor',
    interests: ['Study'],
  };
  await repository.saveProfile(
    snapshot.user.id,
    profileInputSchema.parse({
      ...baseProfile,
      birthDate: '2000-05-15',
      connectionPreference: 'male',
    }),
  );
  assert.equal((await service.session(token)).user.connectionPreference, 'male');
  await assert.rejects(
    repository.saveProfile(
      snapshot.user.id,
      profileInputSchema.parse({
        ...baseProfile,
        birthDate: '2020-01-01',
        connectionPreference: 'female',
      }),
    ),
  );
  // Concurrent edits must serialize at the profile row: a stale adult preference
  // cannot survive a simultaneous birthday change to an ineligible age.
  await Promise.allSettled([
    repository.saveProfile(
      snapshot.user.id,
      profileInputSchema.parse({ ...baseProfile, birthDate: '2020-01-01' }),
    ),
    repository.saveProfile(
      snapshot.user.id,
      profileInputSchema.parse({ ...baseProfile, connectionPreference: 'female' }),
    ),
  ]);
  const afterConcurrentEdit = (await service.session(token)).user;
  assert.equal(afterConcurrentEdit.birthDate, '2020-01-01');
  assert.equal(afterConcurrentEdit.onboarded, false);
  assert.equal(afterConcurrentEdit.connectionPreference, null);
  await repository.saveProfile(
    snapshot.user.id,
    profileInputSchema.parse({ ...baseProfile, birthDate: null }),
  );
  // A failed session INSERT must roll back account/profile creation as well.
  await assert.rejects(
    repository.establishSession(
      { ...identity, subject: subject + '-rollback' },
      hashToken(token),
      randomToken(),
      new Date(Date.now() + 60_000),
    ),
  );
  assert.equal(
    (
      await database.db
        .select()
        .from(accounts)
        .where(eq(accounts.googleSubject, subject + '-rollback'))
    ).length,
    0,
  );
  const a = await start(),
    b = await start();
  const tokens = await Promise.all([
    service.finishLogin(a.state, 'code', a.browser, token),
    service.finishLogin(b.state, 'code', b.browser, token),
  ]);
  assert.equal(
    (await database.db.select().from(accounts).where(eq(accounts.googleSubject, subject))).length,
    1,
  );
  assert.equal(await service.session(token), null);
  assert.equal((await service.session(tokens[0])).user.displayName, 'Neha Singh');
  const atomic = await start();
  const consumed = await Promise.all([
    repository.consumeLogin(hashToken(atomic.state), hashToken(atomic.browser)),
    repository.consumeLogin(hashToken(atomic.state), hashToken(atomic.browser)),
  ]);
  assert.equal(consumed.filter(Boolean).length, 1);
  await repository.deleteSession(hashToken(tokens[0]));
  assert.equal(await service.session(tokens[0]), null);
  await database.db
    .update(sessions)
    .set({ expiresAt: new Date(0) })
    .where(eq(sessions.tokenHash, hashToken(tokens[1])));
  assert.equal(await service.session(tokens[1]), null);
  console.log(
    'Auth database smoke passed: browser-bound single-use login, hashed sessions, profile persistence, concurrent account uniqueness, atomic rollback, rotation, expiry and revocation. Google exchange is stubbed; no real Google login is claimed.',
  );
} finally {
  await database.db
    .delete(accounts)
    .where(inArray(accounts.googleSubject, [subject, subject + '-rollback']));
  if (stateHashes.length)
    await database.db
      .delete(oauthTransactions)
      .where(inArray(oauthTransactions.stateHash, stateHashes));
  await database.onModuleDestroy();
}
