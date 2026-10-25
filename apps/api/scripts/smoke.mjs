import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { access } from 'node:fs/promises';
import { createServer } from 'node:net';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { config } from 'dotenv';
import { Pool } from 'pg';
import { healthResponseSchema, readinessResponseSchema } from '@aaspaas/contracts';

const root = new URL('../../../', import.meta.url);
config({ path: fileURLToPath(new URL('.env', root)), quiet: true });
const entry = fileURLToPath(new URL('apps/api/dist/main.js', root));
await access(entry).catch(() => {
  throw new Error('Build the API first with npm run build.');
});
if (!process.env.DATABASE_URL) throw new Error('Run npm run setup first.');

const portFinder = createServer();
portFinder.listen(0, '127.0.0.1');
await once(portFinder, 'listening');
const address = portFinder.address();
assert(address && typeof address !== 'string');
const port = address.port;
await new Promise((resolve, reject) =>
  portFinder.close((error) => (error ? reject(error) : resolve())),
);

const child = spawn(process.execPath, [entry], {
  cwd: fileURLToPath(root),
  env: { ...process.env, API_HOST: '127.0.0.1', API_PORT: String(port) },
  stdio: ['ignore', 'ignore', 'ignore'],
});
let startupError;
child.once('error', (error) => {
  startupError = error;
});
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  connectionTimeoutMillis: 3_000,
  max: 1,
});

try {
  const base = `http://127.0.0.1:${port}/api`;
  let started = false;
  for (let attempt = 0; attempt < 50; attempt++) {
    if (startupError) throw startupError;
    if (child.exitCode !== null)
      throw new Error(
        'API exited before becoming healthy. Run npm run dev:api to inspect startup.',
      );
    try {
      const response = await fetch(`${base}/health`, { signal: AbortSignal.timeout(1_000) });
      healthResponseSchema.parse(await response.json());
      started = response.ok;
    } catch {
      /* Wait for the application to bind its port. */
    }
    if (started) break;
    await delay(200);
  }
  assert(started, 'API did not start in time.');
  const ready = await fetch(`${base}/ready`, { signal: AbortSignal.timeout(5_000) });
  assert.equal(
    ready.status,
    200,
    'Database is not ready. Run npm run db:up and npm run db:migrate.',
  );
  assert.equal(readinessResponseSchema.parse(await ready.json()).status, 'ready');

  const result = await pool.query(
    'SELECT current_user AS role, rolsuper, rolcreatedb, rolcreaterole FROM pg_roles WHERE rolname = current_user',
  );
  const role = result.rows[0];
  assert.equal(role.role, 'aaspaas_app');
  assert.equal(role.rolsuper, false);
  assert.equal(role.rolcreatedb, false);
  assert.equal(role.rolcreaterole, false);
  await pool.query('SELECT id, name FROM localities LIMIT 1');

  await pool.query('BEGIN');
  try {
    await pool.query('CREATE TABLE public.aaspaas_privilege_probe (id integer)');
    throw new Error('Application user unexpectedly has permission to create schema objects.');
  } catch (error) {
    assert.equal(error.code, '42501', 'Runtime role must be denied schema creation.');
  } finally {
    await pool.query('ROLLBACK');
  }
  console.log(
    'Smoke check passed: API liveness, PostgreSQL readiness, locality migration and restricted runtime role.',
  );
} finally {
  await pool.end();
  if (child.exitCode === null) {
    const exited = once(child, 'exit');
    const timeout = setTimeout(() => child.kill('SIGKILL'), 5_000);
    timeout.unref();
    child.kill('SIGTERM');
    await exited;
    clearTimeout(timeout);
  }
}
