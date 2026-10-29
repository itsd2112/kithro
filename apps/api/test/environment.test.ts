import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { validateEnvironment } from '../src/config/environment.js';

describe('configuration validation', () => {
  it('rejects missing database configuration before startup', () => {
    assert.throws(() => validateEnvironment({}), /DATABASE_URL/);
  });

  it('does not include a secret input value in its validation error', () => {
    assert.throws(
      () => validateEnvironment({ DATABASE_URL: 'https://secret-password.example' }),
      (error: unknown) => error instanceof Error && !error.message.includes('secret-password'),
    );
  });

  it('rejects an out-of-range port', () => {
    assert.throws(
      () =>
        validateEnvironment({
          DATABASE_URL: 'postgresql://app:password@localhost:5433/aaspaas',
          API_PORT: 70000,
        }),
      /API_PORT/,
    );
  });
  it('accepts explicit trusted proxy networks and rejects broad or ambiguous trust', () => {
    const base = { DATABASE_URL: 'postgresql://app:test@localhost:5433/aaspaas' };
    assert.deepEqual(validateEnvironment(base).TRUSTED_PROXY_CIDRS, []);
    assert.deepEqual(
      validateEnvironment({ ...base, TRUSTED_PROXY_CIDRS: '127.0.0.1, 10.20.0.0/16, ::1' })
        .TRUSTED_PROXY_CIDRS,
      ['127.0.0.1', '10.20.0.0/16', '::1'],
    );
    for (const value of [
      'true',
      '1',
      '*',
      '0.0.0.0/0',
      '::/0',
      '10.0.0.1/99',
      'host.example',
      '10.0.0.1/-1',
    ]) {
      assert.throws(
        () => validateEnvironment({ ...base, TRUSTED_PROXY_CIDRS: value }),
        /TRUSTED_PROXY_CIDRS/,
      );
    }
  });
  it('requires matching Google credentials and production HTTPS', () => {
    const base = { DATABASE_URL: 'postgresql://app:test@localhost:5433/aaspaas' };
    assert.throws(
      () => validateEnvironment({ ...base, GOOGLE_CLIENT_ID: 'only-one' }),
      /both GOOGLE/,
    );
    assert.throws(
      () => validateEnvironment({ ...base, NODE_ENV: 'production' }),
      /Production requires/,
    );
    assert.throws(
      () => validateEnvironment({ ...base, WEB_ORIGIN: 'http://localhost:5173/path' }),
      /must be an origin/,
    );
    assert.throws(
      () => validateEnvironment({ ...base, GOOGLE_REDIRECT_URI: 'https://app.example/other' }),
      /callback/,
    );
    const production = validateEnvironment({
      ...base,
      NODE_ENV: 'production',
      TRUSTED_PROXY_CIDRS: '127.0.0.1',
      WEB_ORIGIN: 'https://app.example',
      GOOGLE_REDIRECT_URI: 'https://app.example/api/auth/google/callback',
      GOOGLE_CLIENT_ID: 'client',
      GOOGLE_CLIENT_SECRET: 'secret',
    });
    assert.equal(production.NODE_ENV, 'production');
    assert.throws(
      () => validateEnvironment({ ...production, TRUSTED_PROXY_CIDRS: '' }),
      /Production requires explicit TRUSTED_PROXY_CIDRS/,
    );
    assert.throws(
      () =>
        validateEnvironment({
          ...production,
          TRUSTED_PROXY_CIDRS: '',
          GOOGLE_REDIRECT_URI: 'https://other.example/api/auth/google/callback',
        }),
      /same origin/,
    );
  });
  it('permits untrusted ingress only for a Render QA origin with no trusted proxies', () => {
    const qa = {
      DATABASE_URL: 'postgresql://app:test@localhost/test',
      NODE_ENV: 'production',
      WEB_ORIGIN: 'https://kithro-qa.onrender.com',
      GOOGLE_REDIRECT_URI: 'https://kithro-qa.onrender.com/api/auth/google/callback',
      GOOGLE_CLIENT_ID: 'client',
      GOOGLE_CLIENT_SECRET: 'secret',
      QA_UNTRUSTED_INGRESS: 'true',
    };
    assert.deepEqual(validateEnvironment(qa).TRUSTED_PROXY_CIDRS, []);
    assert.throws(
      () => validateEnvironment({ ...qa, TRUSTED_PROXY_CIDRS: '127.0.0.1' }),
      /QA_UNTRUSTED_INGRESS/,
    );
    assert.throws(
      () =>
        validateEnvironment({
          ...qa,
          WEB_ORIGIN: 'https://kithro.in',
          GOOGLE_REDIRECT_URI: 'https://kithro.in/api/auth/google/callback',
        }),
      /QA_UNTRUSTED_INGRESS/,
    );
  });
});
