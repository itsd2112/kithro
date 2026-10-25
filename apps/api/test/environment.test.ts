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
});
