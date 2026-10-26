import 'reflect-metadata';
import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { ConfigModule } from '@nestjs/config';
import request from 'supertest';
import type { TokenPayload } from 'google-auth-library';
import { ageInYears, type AccountProfile, type ProfileInput } from '@aaspaas/contracts';
import { configureApp } from '../src/bootstrap.js';
import { AuthModule } from '../src/auth/auth.module.js';
import { normalizeProfilePreference } from '../src/auth/profile-preferences.js';
import { AccountAccess } from '../src/auth/account-access.service.js';
import type { Request } from 'express';
import { AuthRepository } from '../src/auth/auth.repository.js';
import {
  GoogleService,
  hashToken,
  randomToken,
  validateGoogleIdentity,
  type GoogleIdentity,
} from '../src/auth/google.service.js';
import { DatabaseService } from '../src/database/database.service.js';
import { validateEnvironment } from '../src/config/environment.js';

type Login = {
  stateHash: string;
  browserHash: string;
  nonce: string;
  codeVerifier: string;
  expiresAt: Date;
};
class MemoryRepository {
  logins = new Map<string, Login>();
  users = new Map<string, AccountProfile>();
  sessions = new Map<string, { userId: string; csrfToken: string; expiresAt: Date }>();
  async beginLogin(input: Login) {
    this.logins.set(input.stateHash, input);
  }
  async consumeLogin(state: string, browser: string) {
    const tx = this.logins.get(state);
    if (!tx || tx.browserHash !== browser || tx.expiresAt <= new Date()) return undefined;
    this.logins.delete(state);
    return tx;
  }
  async establishSession(
    identity: GoogleIdentity,
    tokenHash: string,
    csrfToken: string,
    expiresAt: Date,
    previousHash?: string,
  ) {
    let user = this.users.get(identity.subject);
    if (!user) {
      user = {
        id: randomUUID(),
        email: identity.email,
        displayName: identity.displayName,
        locality: null,
        district: null,
        interests: [],
        specificInterests: [],
        onboarded: false,
        birthDate: null,
        age: null,
        gender: null,
        connectionPreference: null,
        discoverable: false,
        connectionPurpose: '',
      };
      this.users.set(identity.subject, user);
    }
    if (previousHash) this.sessions.delete(previousHash);
    this.sessions.set(tokenHash, { userId: user.id, csrfToken, expiresAt });
    return user.id;
  }
  async getSession(tokenHash: string) {
    const session = this.sessions.get(tokenHash);
    if (!session || session.expiresAt <= new Date()) return null;
    const user = [...this.users.values()].find((value) => value.id === session.userId);
    return user
      ? { user: { ...user, age: ageInYears(user.birthDate) }, csrfToken: session.csrfToken }
      : null;
  }
  async saveProfile(id: string, input: ProfileInput) {
    const user = [...this.users.values()].find((value) => value.id === id);
    if (user) Object.assign(user, normalizeProfilePreference(input, user), { onboarded: true });
  }
  async deleteSession(hash: string) {
    this.sessions.delete(hash);
  }
}
const origin = 'http://localhost:5173';
const cookieValue = (headers: string | string[] | undefined, name: string): string => {
  const header = (Array.isArray(headers) ? headers : [headers]).find((value) =>
    value?.startsWith(name + '='),
  );
  assert(header);
  return header.split(';')[0]!;
};

describe('Google login and account HTTP security', () => {
  let app: INestApplication;
  let repository: MemoryRepository;
  let google: {
    configured: boolean;
    redirectUri: string;
    authorizationUrl: (state: string, nonce: string, verifier: string) => string;
    exchange: (code: string) => Promise<GoogleIdentity>;
  };
  beforeEach(async () => {
    repository = new MemoryRepository();
    google = {
      configured: true,
      redirectUri: origin + '/api/auth/google/callback',
      authorizationUrl: (state, nonce, verifier) => {
        assert.equal(verifier.length, 43);
        return `https://accounts.google.com/o/oauth2/v2/auth?state=${state}&nonce=${nonce}`;
      },
      exchange: async (code) => {
        if (code !== 'valid-code') throw new Error('private-provider-details');
        return {
          subject: 'google-test-subject',
          email: 'member@example.com',
          displayName: 'Local Member',
        };
      },
    };
    const module = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          ignoreEnvFile: true,
          load: [
            () =>
              validateEnvironment({
                NODE_ENV: 'test',
                WEB_ORIGIN: origin,
                DATABASE_URL: 'postgresql://test:test@127.0.0.1:1/test',
              }),
          ],
        }),
        AuthModule,
      ],
    })
      .overrideProvider(AuthRepository)
      .useValue(repository)
      .overrideProvider(GoogleService)
      .useValue(google)
      .overrideProvider(DatabaseService)
      .useValue({})
      .compile();
    app = module.createNestApplication();
    configureApp(app, origin);
    await app.init();
  });
  afterEach(async () => {
    await app.close();
  });
  const http = () => request(app.getHttpServer());
  async function start() {
    const r = await http().get('/api/auth/google').set('Host', 'localhost:5173').expect(302);
    const url = new URL(String(r.headers.location));
    return {
      state: url.searchParams.get('state')!,
      browser: cookieValue(r.headers['set-cookie'], 'aaspaas_login'),
    };
  }
  async function login(previous?: string) {
    const tx = await start();
    const r = await http()
      .get('/api/auth/google/callback')
      .query({ state: tx.state, code: 'valid-code' })
      .set('Cookie', [tx.browser, ...(previous ? [previous] : [])])
      .expect(302);
    assert.equal(r.headers.location, origin + '/');
    return { cookie: cookieValue(r.headers['set-cookie'], 'aaspaas_session'), response: r };
  }
  async function member() {
    const { cookie } = await login();
    const response = await http().get('/api/auth/session').set('Cookie', cookie).expect(200);
    return { cookie, csrf: response.body.csrfToken as string };
  }
  const input = {
    birthDate: '2000-05-15',
    displayName: 'Neha Singh',
    locality: 'मेरा गाँव',
    district: 'Bijnor',
    interests: ['Study', 'Sports'],
  };

  it('returns an anonymous no-store session without exposing database/session details', async () => {
    const r = await http().get('/api/auth/session').expect(200);
    assert.deepEqual(r.body, { googleConfigured: true, user: null, csrfToken: null });
    assert.equal(r.headers['cache-control'], 'no-store');
  });
  it('uses a fixed canonical callback origin before starting login', async () => {
    const r = await http().get('/api/auth/google').set('Host', '127.0.0.1:5173').expect(302);
    assert.equal(r.headers.location, origin + '/api/auth/google');
    assert.equal(repository.logins.size, 0);
  });
  it('handles missing provider configuration without a fake login', async () => {
    google.configured = false;
    const r = await http().get('/api/auth/google').set('Host', 'localhost:5173').expect(302);
    assert.equal(r.headers.location, origin + '/?auth=unavailable');
    assert.equal(repository.users.size, 0);
  });
  it('creates opaque HttpOnly SameSite sessions and only stores token hashes', async () => {
    const { cookie, response } = await login();
    const header = String(response.headers['set-cookie']);
    assert.match(header, /HttpOnly/);
    assert.match(header, /SameSite=Lax/);
    assert.match(header, /Path=\//);
    const raw = cookie.split('=')[1]!;
    assert.equal(raw.length, 43);
    assert(repository.sessions.has(hashToken(raw)));
    assert(!repository.sessions.has(raw));
    const r = await http().get('/api/auth/session').set('Cookie', cookie).expect(200);
    assert.equal(r.body.user.onboarded, false);
    assert.equal(r.body.user.email, 'member@example.com');
    assert(!JSON.stringify(r.body).includes(raw));
  });
  it('rejects callback login without its browser-bound cookie', async () => {
    const tx = await start();
    const r = await http()
      .get('/api/auth/google/callback')
      .query({ state: tx.state, code: 'valid-code' })
      .expect(302);
    assert.equal(r.headers.location, origin + '/?auth=failed');
    assert.equal(repository.users.size, 0);
  });
  it('rejects swapped browser cookies and expired transactions', async () => {
    const a = await start(),
      b = await start();
    const r = await http()
      .get('/api/auth/google/callback')
      .query({ state: a.state, code: 'valid-code' })
      .set('Cookie', b.browser)
      .expect(302);
    assert.equal(r.headers.location, origin + '/?auth=failed');
    repository.logins.get(hashToken(a.state))!.expiresAt = new Date(0);
    const expired = await http()
      .get('/api/auth/google/callback')
      .query({ state: a.state, code: 'valid-code' })
      .set('Cookie', a.browser)
      .expect(302);
    assert.equal(expired.headers.location, origin + '/?auth=failed');
    assert.equal(repository.users.size, 0);
  });
  it('consumes OAuth state once and sanitizes provider failures', async () => {
    const tx = await start();
    const bad = await http()
      .get('/api/auth/google/callback')
      .query({ state: tx.state, code: 'bad-code' })
      .set('Cookie', tx.browser)
      .expect(302);
    assert.equal(bad.headers.location, origin + '/?auth=failed');
    assert(!JSON.stringify(bad.headers).includes('private-provider-details'));
    const replay = await http()
      .get('/api/auth/google/callback')
      .query({ state: tx.state, code: 'valid-code' })
      .set('Cookie', tx.browser)
      .expect(302);
    assert.equal(replay.headers.location, origin + '/?auth=failed');
    assert.equal(repository.users.size, 0);
  });
  it('rotates a previous session on login without duplicating the account', async () => {
    const first = await login();
    const next = await login(first.cookie);
    assert.notEqual(first.cookie, next.cookie);
    assert.equal(repository.users.size, 1);
    assert.equal(repository.sessions.size, 1);
    const old = await http().get('/api/auth/session').set('Cookie', first.cookie).expect(200);
    assert.equal(old.body.user, null);
  });
  it('rejects profile writes without a session, exact Origin and CSRF token', async () => {
    await http().put('/api/auth/profile').set('Origin', origin).send(input).expect(401);
    const m = await member();
    await http()
      .put('/api/auth/profile')
      .set('Cookie', m.cookie)
      .set('X-CSRF-Token', m.csrf)
      .send(input)
      .expect(403);
    await http()
      .put('/api/auth/profile')
      .set('Origin', 'https://evil.example')
      .set('Cookie', m.cookie)
      .set('X-CSRF-Token', m.csrf)
      .send(input)
      .expect(403);
    await http()
      .put('/api/auth/profile')
      .set('Origin', origin)
      .set('Cookie', m.cookie)
      .send(input)
      .expect(403);
    await http()
      .put('/api/auth/profile')
      .set('Origin', origin)
      .set('Cookie', m.cookie)
      .set('X-CSRF-Token', randomToken())
      .send(input)
      .expect(403);
  });
  it('requires an adult birthday for first onboarding even when age is forged', async () => {
    const m = await member();
    const withoutBirthday = Object.fromEntries(
      Object.entries(input).filter(([key]) => key !== 'birthDate'),
    );
    for (const body of [
      withoutBirthday,
      { ...withoutBirthday, age: 25 },
      { ...input, birthDate: null },
      { ...input, birthDate: '2015-01-01' },
    ]) {
      await http()
        .put('/api/auth/profile')
        .set('Origin', origin)
        .set('Cookie', m.cookie)
        .set('X-CSRF-Token', m.csrf)
        .send(body)
        .expect(400);
    }
    assert.equal([...repository.users.values()][0]!.onboarded, false);
  });
  it('denies legacy missing-age and minor profiles at the shared access gate, while allowing logout', async () => {
    const m = await member();
    const user = [...repository.users.values()][0]!;
    const access = app.get(AccountAccess);
    const req = {
      headers: { cookie: m.cookie },
      get: (name: string) => (name === 'origin' ? origin : m.csrf),
    } as Request;
    user.onboarded = true;
    for (const birthDate of [null, '2015-01-01']) {
      user.birthDate = birthDate;
      await assert.rejects(access.require(req), /18 or older/);
      await assert.rejects(access.require(req, true), /18 or older/);
    }
    user.birthDate = '2000-05-15';
    assert.equal((await access.require(req, true)).id, user.id);
    user.birthDate = null;
    await http()
      .post('/api/auth/logout')
      .set('Origin', origin)
      .set('Cookie', m.cookie)
      .set('X-CSRF-Token', m.csrf)
      .expect(204);
  });
  it('saves a Unicode village profile with interests, with required birthday and without privileged fields', async () => {
    const m = await member();
    const r = await http()
      .put('/api/auth/profile')
      .set('Origin', origin)
      .set('Cookie', m.cookie)
      .set('X-CSRF-Token', m.csrf)
      .send({ ...input, id: 'someone-else', email: 'attacker@example.com', role: 'admin' })
      .expect(200);
    assert.equal(r.body.user.locality, 'मेरा गाँव');
    assert.equal(r.body.user.onboarded, true);
    assert.equal(r.body.user.email, 'member@example.com');
    assert.equal(r.body.user.role, undefined);
    assert.equal(r.body.user.age, ageInYears(input.birthDate));
    assert.equal(r.body.user.birthDate, input.birthDate);
    assert.equal(r.body.user.gender, null);
    assert.deepEqual(r.body.user.interests, ['Study', 'Sports']);
  });
  it('saves private date of birth and optional gender, derives age and allows clearing gender', async () => {
    const m = await member();
    const update = (body: object) =>
      http()
        .put('/api/auth/profile')
        .set('Origin', origin)
        .set('Cookie', m.cookie)
        .set('X-CSRF-Token', m.csrf)
        .send(body);
    const result = await update({
      ...input,
      birthDate: '2000-05-15',
      gender: 'female',
      age: 99,
    }).expect(200);
    assert.equal(result.body.user.birthDate, '2000-05-15');
    assert.equal(result.body.user.gender, 'female');
    assert.equal(result.body.user.age, ageInYears('2000-05-15'));
    const read = await http().get('/api/auth/session').set('Cookie', m.cookie).expect(200);
    assert.equal(read.body.user.birthDate, '2000-05-15');
    await update({ ...input, birthDate: null, gender: null }).expect(400);
    const cleared = await update({ ...input, gender: null }).expect(200);
    assert.equal(cleared.body.user.birthDate, input.birthDate);
    assert.equal(cleared.body.user.age, ageInYears(input.birthDate));
    assert.equal(cleared.body.user.gender, null);
    const anonymous = await http().get('/api/auth/session').expect(200);
    assert.equal(anonymous.body.user, null);
    assert(!JSON.stringify(anonymous.body).includes('2000-05-15'));
  });
  it('rejects impossible/future birthdays and unknown gender values and under-18 birthdays', async () => {
    const m = await member();
    const update = (extra: object) =>
      http()
        .put('/api/auth/profile')
        .set('Origin', origin)
        .set('Cookie', m.cookie)
        .set('X-CSRF-Token', m.csrf)
        .send({ ...input, ...extra });
    for (const extra of [
      { birthDate: '2023-02-29' },
      { birthDate: '9999-01-01' },
      { birthDate: '1900-01-01T00:00:00Z' },
      { birthDate: '1700-01-01' },
      { gender: 'invalid' },
    ])
      await update(extra).expect(400);
    await update({ birthDate: '2020-01-01', gender: 'prefer_not_to_say' }).expect(400);
    await update({ birthDate: null }).expect(400);
  });
  it('allows adult preferences, including using a previously saved birthday, and rejects removing a required birthday', async () => {
    const m = await member();
    const update = (extra: object) =>
      http()
        .put('/api/auth/profile')
        .set('Origin', origin)
        .set('Cookie', m.cookie)
        .set('X-CSRF-Token', m.csrf)
        .send({ ...input, ...extra });
    await update({ birthDate: '2000-05-15' }).expect(200);
    const result = await update({ connectionPreference: 'male' }).expect(200);
    assert.equal(result.body.user.connectionPreference, 'male');
    assert.equal(result.body.user.birthDate, '2000-05-15');
    await update({ birthDate: null }).expect(400);
    const withoutBirthday = Object.fromEntries(
      Object.entries(input).filter(([key]) => key !== 'birthDate'),
    );
    const preserved = await http()
      .put('/api/auth/profile')
      .set('Origin', origin)
      .set('Cookie', m.cookie)
      .set('X-CSRF-Token', m.csrf)
      .send(withoutBirthday)
      .expect(200);
    assert.equal(preserved.body.user.birthDate, '2000-05-15');
  });
  it('rejects direct preference writes for missing/under-18 birthdays and ignores caller-supplied age', async () => {
    const m = await member();
    const update = (extra: object) =>
      http()
        .put('/api/auth/profile')
        .set('Origin', origin)
        .set('Cookie', m.cookie)
        .set('X-CSRF-Token', m.csrf)
        .send({ ...input, ...extra });
    await update({ birthDate: null, connectionPreference: 'female', age: 25 }).expect(400);
    await update({ birthDate: '2020-01-01', connectionPreference: 'male', age: 25 }).expect(400);
    await update({ birthDate: '2020-01-01', connectionPreference: 'any' }).expect(400);
    await update({ birthDate: '2000-05-15', connectionPreference: 'invalid' }).expect(400);
    await update({ birthDate: '2020-01-01' }).expect(400);
  });
  it('requires explicit adult opt-in and a purpose, and rejects changing to a younger or missing birthday', async () => {
    const m = await member();
    const update = (extra: object) =>
      http()
        .put('/api/auth/profile')
        .set('Origin', origin)
        .set('Cookie', m.cookie)
        .set('X-CSRF-Token', m.csrf)
        .send({ ...input, ...extra });
    assert.equal((await update({}).expect(200)).body.user.discoverable, false);
    await update({
      birthDate: null,
      discoverable: true,
      connectionPurpose: 'Looking for study partners.',
    }).expect(400);
    await update({ birthDate: '2000-01-01', discoverable: true }).expect(400);
    const enabled = await update({
      birthDate: '2000-01-01',
      discoverable: true,
      connectionPurpose: 'Looking for study partners.',
    }).expect(200);
    assert.equal(enabled.body.user.discoverable, true);
    await update({ birthDate: '2015-01-01' }).expect(400);
    await update({ birthDate: null }).expect(400);
    assert.equal(
      (await http().get('/api/auth/session').set('Cookie', m.cookie)).body.user.discoverable,
      true,
    );
    await update({ connectionPurpose: '<script>' }).expect(400);
  });
  it('saves optional specific interests, validates their categories and clears orphaned selections', async () => {
    const m = await member();
    const update = (extra: object) =>
      http()
        .put('/api/auth/profile')
        .set('Origin', origin)
        .set('Cookie', m.cookie)
        .set('X-CSRF-Token', m.csrf)
        .send({ ...input, ...extra });
    assert.deepEqual((await update({}).expect(200)).body.user.specificInterests, []);
    const saved = await update({
      interests: ['Study', 'Learning'],
      specificInterests: ['ssc', 'coding'],
    }).expect(200);
    assert.deepEqual(saved.body.user.specificInterests, ['ssc', 'coding']);
    await update({ specificInterests: ['ssc', 'ssc'] }).expect(400);
    await update({ specificInterests: ['unknown'] }).expect(400);
    await update({ specificInterests: ['gym'] }).expect(400);
    const pruned = await update({ interests: ['Learning'] }).expect(200);
    assert.deepEqual(pruned.body.user.specificInterests, ['coding']);
    assert.deepEqual(
      (await update({ interests: ['Learning'], specificInterests: [] }).expect(200)).body.user
        .specificInterests,
      [],
    );
    // The required birthday remains private on the owner session.
    assert.equal(pruned.body.user.birthDate, input.birthDate);
  });
  it('limits specific interests to ten unique known choices', async () => {
    const m = await member();
    const update = (specificInterests: string[]) =>
      http()
        .put('/api/auth/profile')
        .set('Origin', origin)
        .set('Cookie', m.cookie)
        .set('X-CSRF-Token', m.csrf)
        .send({
          ...input,
          interests: ['Study', 'Fitness', 'Sports', 'Learning', 'Hobbies'],
          specificInterests,
        });
    const ten = [
      'ssc',
      'banking',
      'upsc',
      'school-college',
      'gym',
      'running',
      'walking',
      'yoga',
      'cricket',
      'badminton',
    ];
    await update(ten).expect(200);
    await update([...ten, 'football']).expect(400);
    assert.equal(
      (await http().get('/api/auth/session').set('Cookie', m.cookie).expect(200)).body.user
        .specificInterests.length,
      10,
    );
  });
  it('rejects empty, duplicated or unknown interests and unsafe/oversized labels', async () => {
    const m = await member();
    for (const change of [
      { interests: [] },
      { interests: ['Study', 'Study'] },
      { interests: ['Unknown'] },
      { locality: 'x'.repeat(101) },
      { displayName: '<script>' },
    ]) {
      await http()
        .put('/api/auth/profile')
        .set('Origin', origin)
        .set('Cookie', m.cookie)
        .set('X-CSRF-Token', m.csrf)
        .send({ ...input, ...change })
        .expect(400);
    }
  });
  it('protects logout and revokes the session in the database', async () => {
    const m = await member();
    await http().post('/api/auth/logout').set('Cookie', m.cookie).expect(403);
    const r = await http()
      .post('/api/auth/logout')
      .set('Origin', origin)
      .set('Cookie', m.cookie)
      .set('X-CSRF-Token', m.csrf)
      .expect(204);
    assert.match(String(r.headers['set-cookie']), /Expires=Thu, 01 Jan 1970/);
    assert.equal(repository.sessions.size, 0);
    const out = await http().get('/api/auth/session').set('Cookie', m.cookie).expect(200);
    assert.equal(out.body.user, null);
  });
  it('does not authenticate expired or malformed session cookies', async () => {
    const m = await member();
    for (const value of repository.sessions.values()) value.expiresAt = new Date(0);
    const r = await http().get('/api/auth/session').set('Cookie', m.cookie).expect(200);
    assert.equal(r.body.user, null);
    const bad = await http()
      .get('/api/auth/session')
      .set('Cookie', 'aaspaas_session=not-a-token')
      .expect(200);
    assert.equal(bad.body.user, null);
  });
  it('bounds unauthenticated login attempts', async () => {
    for (let i = 0; i < 10; i++) await start();
    await http().get('/api/auth/google').set('Host', 'localhost:5173').expect(429);
    assert.equal(repository.logins.size, 10);
  });
});

describe('verified Google identity claims', () => {
  const payload = {
    iss: 'https://accounts.google.com',
    aud: 'client-id',
    iat: 1,
    exp: 9999999999,
    sub: 'google-sub',
    email: 'member@example.com',
    email_verified: true,
    nonce: 'expected',
    name: 'Member',
  } as TokenPayload;
  it('requires matching nonce, stable subject and verified email after SDK verification', () => {
    assert.equal(validateGoogleIdentity(payload, 'expected').subject, 'google-sub');
    assert.throws(() => validateGoogleIdentity(payload, 'wrong'));
    assert.throws(() => validateGoogleIdentity({ ...payload, email_verified: false }, 'expected'));
    assert.throws(() => validateGoogleIdentity({ ...payload, sub: '' }, 'expected'));
    assert.throws(() => validateGoogleIdentity(undefined, 'expected'));
  });
});
