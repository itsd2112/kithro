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
      WEB_ORIGIN: 'https://app.example',
      GOOGLE_REDIRECT_URI: 'https://api.example/api/auth/google/callback',
      GOOGLE_CLIENT_ID: 'client',
      GOOGLE_CLIENT_SECRET: 'secret',
    });
    assert.equal(production.NODE_ENV, 'production');
  });
});
