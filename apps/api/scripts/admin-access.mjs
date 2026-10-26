import { config } from 'dotenv';
import { fileURLToPath } from 'node:url';
import { Pool } from 'pg';
config({ path: fileURLToPath(new URL('../../../.env', import.meta.url)), quiet: true });
const [accountId, option] = process.argv.slice(2);
if (
  !accountId ||
  !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(accountId) ||
  (option && option !== '--revoke')
) {
  console.error('Usage: npm run admin:grant -- <account UUID> [--revoke]');
  process.exit(1);
}
if (!process.env.DATABASE_ADMIN_URL) {
  console.error('DATABASE_ADMIN_URL is required.');
  process.exit(1);
}
const pool = new Pool({
  connectionString: process.env.DATABASE_ADMIN_URL,
  connectionTimeoutMillis: 3000,
});
try {
  if (option === '--revoke') {
    await pool.query('DELETE FROM moderator_accounts WHERE account_id=$1', [accountId]);
    console.log('Moderator access revoked for ' + accountId);
  } else {
    const result = await pool.query(
      'INSERT INTO moderator_accounts (account_id) SELECT a.id FROM accounts a JOIN profiles p ON p.account_id=a.id WHERE a.id=$1 AND a.suspended_at IS NULL AND p.onboarded_at IS NOT NULL ON CONFLICT DO NOTHING RETURNING account_id',
      [accountId],
    );
    if (!result.rowCount) {
      const existing = await pool.query(
        'SELECT account_id FROM moderator_accounts WHERE account_id=$1',
        [accountId],
      );
      if (!existing.rowCount)
        throw new Error('Account must exist, be active and have a completed profile.');
    }
    console.log('Moderator access enabled for ' + accountId);
  }
} catch (e) {
  console.error(
    e instanceof Error && e.message.startsWith('Account must')
      ? e.message
      : 'Could not update moderator access. Check the database and migration.',
  );
  process.exitCode = 1;
} finally {
  await pool.end();
}
