// Test a packaged release against a disposable LOCAL database. Never targets the app database.
import { randomUUID } from 'node:crypto';
import { createServer } from 'node:net';
import { spawn, spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';
import { config } from 'dotenv';
import { Pool } from 'pg';

const root = fileURLToPath(new URL('../', import.meta.url));
config({ path: root + '.env', quiet: true });
const release = resolve(process.argv[2] || '');
if (
  !process.argv[2] ||
  process.env.NODE_ENV === 'production' ||
  !process.env.DATABASE_ADMIN_URL ||
  !process.env.DATABASE_URL
)
  throw new Error('Pass a release directory and configure local development database URLs.');
const adminUrl = new URL(process.env.DATABASE_ADMIN_URL);
const appUrl = new URL(process.env.DATABASE_URL);
if (
  ![adminUrl.hostname, appUrl.hostname].every((host) =>
    ['localhost', '127.0.0.1', '[::1]'].includes(host),
  )
)
  throw new Error('Release smoke only accepts local database hosts.');
const name = `aaspaas_release_${randomUUID().replaceAll('-', '')}`;
const admin = new Pool({ connectionString: adminUrl.href, max: 1 });
const appRole = decodeURIComponent(appUrl.username);
if (!/^[a-z_][a-z0-9_]*$/.test(appRole)) throw new Error('Unexpected local database role.');
let created = false;
let server;
try {
  await admin.query(`CREATE DATABASE "${name}"`);
  created = true;
  const targetAdmin = new URL(adminUrl);
  targetAdmin.pathname = '/' + name;
  const targetApp = new URL(appUrl);
  targetApp.pathname = '/' + name;
  const migration = spawnSync(process.execPath, ['scripts/migrate-release.mjs'], {
    cwd: release,
    env: { ...process.env, DATABASE_ADMIN_URL: targetAdmin.href },
    encoding: 'utf8',
    timeout: 30000,
  });
  if (migration.status !== 0) throw new Error('Packaged migration failed.');
  const target = new Pool({ connectionString: targetAdmin.href, max: 1 });
  try {
    await target.query(`GRANT CONNECT ON DATABASE "${name}" TO "${appRole}"`);
    await target.query(`GRANT USAGE ON SCHEMA public TO "${appRole}"`);
    await target.query(
      `GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO "${appRole}"`,
    );
    await target.query(`GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO "${appRole}"`);
    const found = await target.query("SELECT to_regclass('public.groups') AS groups");
    if (!found.rows[0]?.groups) throw new Error('Migrated schema was not created.');
  } finally {
    await target.end();
  }
  const reservation = createServer();
  await new Promise((resolveListen, reject) =>
    reservation.listen(0, '127.0.0.1', resolveListen).on('error', reject),
  );
  const port = reservation.address().port;
  await new Promise((resolveClose, reject) =>
    reservation.close((error) => (error ? reject(error) : resolveClose())),
  );
  server = spawn(process.execPath, ['apps/api/dist/main.js'], {
    cwd: release,
    stdio: 'ignore',
    env: {
      ...process.env,
      NODE_ENV: 'production',
      WEB_ORIGIN: 'https://example.invalid',
      GOOGLE_REDIRECT_URI: 'https://example.invalid/api/auth/google/callback',
      GOOGLE_CLIENT_ID: 'test-client',
      GOOGLE_CLIENT_SECRET: 'test-secret',
      TRUSTED_PROXY_CIDRS: '127.0.0.1',
      API_HOST: '127.0.0.1',
      API_PORT: String(port),
      DATABASE_URL: targetApp.href,
    },
  });
  let ready = false;
  for (let attempt = 0; attempt < 40; attempt++) {
    if (server.exitCode !== null) break;
    try {
      const response = await fetch(`http://127.0.0.1:${port}/api/ready`);
      if (response.ok && (await response.json()).database === 'connected') {
        ready = true;
        break;
      }
    } catch {
      /* Wait for startup. */
    }
    await delay(250);
  }
  if (!ready) throw new Error('Packaged API did not become ready using the restricted app role.');
  console.log('Packaged migrations and API readiness passed against an isolated local database.');
} finally {
  if (server && server.exitCode === null) {
    const exited = new Promise((done) => server.once('exit', done));
    server.kill('SIGTERM');
    await exited;
  }
  if (created) await admin.query(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
  await admin.end();
}
