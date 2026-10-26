import 'reflect-metadata';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { config } from 'dotenv';
import { Pool } from 'pg';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { ConfigService } from '@nestjs/config';
import { DatabaseService } from '../dist/database/database.service.js';
import { AuthRepository } from '../dist/auth/auth.repository.js';
import { AccountDeletionService } from '../dist/auth/account-deletion.service.js';
import { GroupsService } from '../dist/groups/groups.service.js';
import { validateEnvironment } from '../dist/config/environment.js';
import { randomToken, hashToken } from '../dist/auth/google.service.js';
const root = fileURLToPath(new URL('../../../', import.meta.url));
config({ path: root + '.env', quiet: true });
if (process.env.NODE_ENV === 'production' || !process.env.DATABASE_ADMIN_URL)
  throw new Error('Recovery smoke requires a local development admin connection.');
const adminUrl = new URL(process.env.DATABASE_ADMIN_URL);
if (!['localhost', '127.0.0.1', '[::1]'].includes(adminUrl.hostname))
  throw new Error('Recovery smoke only accepts a local database host.');
const tag = randomUUID().replaceAll('-', '');
const sourceName = 'aaspaas_recovery_source_' + tag,
  targetName = 'aaspaas_recovery_target_' + tag;
const admin = new Pool({ connectionString: adminUrl.href, max: 1, connectionTimeoutMillis: 3000 });
const created = [],
  pools = [],
  runtimes = [];
function urlFor(name) {
  const url = new URL(adminUrl);
  url.pathname = '/' + name;
  return url.href;
}
async function docker(args, input) {
  return new Promise((resolve, reject) => {
    const child = spawn('docker', ['compose', 'exec', '-T', 'postgres', ...args], {
      cwd: root,
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    const output = [];
    let failed = false;
    child.stdout.on('data', (chunk) => output.push(chunk));
    child.stderr.resume();
    child.stdin.on('error', () => {});
    child.on('error', () => {
      failed = true;
      reject(new Error('Local PostgreSQL backup tool could not start.'));
    });
    child.on('close', (code) => {
      if (!failed) {
        if (code === 0) resolve(Buffer.concat(output));
        else reject(new Error('Local PostgreSQL backup/restore failed.'));
      }
    });
    child.stdin.end(input);
  });
}
function runtime(name) {
  const db = new DatabaseService(
    new ConfigService(
      validateEnvironment({ ...process.env, NODE_ENV: 'test', DATABASE_URL: urlFor(name) }),
    ),
  );
  runtimes.push(db);
  return db;
}
try {
  for (const name of [sourceName, targetName]) {
    // Only fresh generated database names can ever be dump/restore/drop targets.
    assert.match(name, /^aaspaas_recovery_(source|target)_[a-f0-9]{32}$/);
    await admin.query(`CREATE DATABASE "${name}"`);
    created.push(name);
    const pool = new Pool({ connectionString: urlFor(name), max: 1 });
    pools.push(pool);
  }
  await migrate(drizzle(pools[0]), {
    migrationsFolder: fileURLToPath(new URL('../drizzle', import.meta.url)),
  });
  const db = runtime(sourceName),
    repo = new AuthRepository(db),
    groups = new GroupsService(db),
    deletion = new AccountDeletionService(db);
  async function account(name) {
    const id = await repo.establishSession(
      { subject: 'recovery-' + randomUUID(), email: 'qa@example.invalid', displayName: name },
      hashToken(randomToken()),
      randomToken(),
      new Date(Date.now() + 600000),
    );
    await repo.saveProfile(id, {
      displayName: name,
      birthDate: '2000-01-01',
      locality: 'Recovery QA',
      district: 'Bijnor',
      interests: ['Study'],
    });
    return id;
  }
  const deleted = await account('Deleted QA'),
    survivor = await account('Surviving QA');
  const groupInput = {
    requestId: randomUUID(),
    name: 'Recovery QA Group',
    description: 'Disposable recovery test fixture only.',
    locality: 'Recovery QA',
    district: 'Bijnor',
    interest: 'Study',
  };
  const owned = await groups.create(deleted, groupInput);
  const shared = await groups.create(survivor, { ...groupInput, requestId: randomUUID() });
  await groups.membership(shared.id, deleted, true);
  await groups.sendMessage(shared.id, deleted, {
    body: 'Deleted author QA',
    clientMessageId: randomUUID(),
  });
  await groups.sendMessage(shared.id, survivor, {
    body: 'Surviving author QA',
    clientMessageId: randomUUID(),
  });
  const username = decodeURIComponent(adminUrl.username);
  const dump = await docker([
    'pg_dump',
    '-U',
    username,
    '--format=custom',
    '--no-owner',
    '--no-acl',
    sourceName,
  ]);
  assert(dump.length > 0);
  const csrf = randomToken();
  await deletion.remove(deleted, csrf, {
    confirmation: 'DELETE',
    token: (await deletion.preview(deleted, csrf)).token,
  });
  assert.equal(
    (await pools[0].query('SELECT count(*)::int AS count FROM accounts WHERE id=$1', [deleted]))
      .rows[0].count,
    0,
  );
  await docker(
    [
      'pg_restore',
      '-U',
      username,
      '--exit-on-error',
      '--no-owner',
      '--no-acl',
      '--dbname',
      targetName,
    ],
    dump,
  );
  // A snapshot predates deletion. Reconcile an external list BEFORE opening traffic.
  assert.equal(
    (await pools[1].query('SELECT count(*)::int AS count FROM accounts WHERE id=$1', [deleted]))
      .rows[0].count,
    1,
  );
  const restored = runtime(targetName),
    reconcile = new AccountDeletionService(restored);
  for (const id of [deleted]) {
    const secret = randomToken();
    await reconcile.remove(id, secret, {
      confirmation: 'DELETE',
      token: (await reconcile.preview(id, secret)).token,
    });
  }
  assert.equal(
    (await pools[1].query('SELECT count(*)::int AS count FROM accounts WHERE id=$1', [deleted]))
      .rows[0].count,
    0,
  );
  assert.equal(
    (await pools[1].query('SELECT count(*)::int AS count FROM accounts WHERE id=$1', [survivor]))
      .rows[0].count,
    1,
  );
  assert.equal(
    (await pools[1].query('SELECT count(*)::int AS count FROM groups WHERE id=$1', [owned.id]))
      .rows[0].count,
    0,
  );
  assert.equal(
    (
      await pools[1].query('SELECT count(*)::int AS count FROM group_messages WHERE group_id=$1', [
        shared.id,
      ])
    ).rows[0].count,
    1,
  );
  await pools[1].query('TRUNCATE sessions, oauth_transactions');
  console.log(
    'Isolated recovery passed: real migrations, pg_dump/pg_restore, pre-deletion snapshot reconciliation, owned-group/message cleanup, surviving account/history and restored-session revocation. Only generated QA databases used. This does not configure production backups or a durable deletion journal.',
  );
} catch {
  console.error(
    'Isolated recovery check failed. Check local Docker/PostgreSQL, admin privileges and migrations.',
  );
  process.exitCode = 1;
} finally {
  await Promise.allSettled(runtimes.map((db) => db.onModuleDestroy()));
  await Promise.allSettled(pools.map((pool) => pool.end()));
  for (const name of created.reverse())
    await admin.query(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`).catch(() => {
      console.error('A generated QA recovery database needs cleanup: ' + name);
      process.exitCode = 1;
    });
  await admin.end();
}
