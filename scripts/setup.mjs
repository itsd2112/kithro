import { randomBytes } from 'node:crypto';
import { access, chmod, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const root = new URL('../', import.meta.url);
const envFile = new URL('.env', root);

try {
  await access(envFile);
  console.log('Existing .env preserved.');
} catch {
  const adminPassword = randomBytes(24).toString('hex');
  const appPassword = randomBytes(24).toString('hex');
  await writeFile(
    envFile,
    [
      '# Generated for local development only. Never commit this file.',
      'NODE_ENV=development',
      'API_HOST=127.0.0.1',
      'API_PORT=3001',
      'WEB_ORIGIN=http://localhost:5173',
      'VITE_API_BASE_URL=/api',
      'GOOGLE_CLIENT_ID=',
      'GOOGLE_CLIENT_SECRET=',
      'GOOGLE_REDIRECT_URI=http://localhost:5173/api/auth/google/callback',
      'POSTGRES_PORT=5433',
      'POSTGRES_USER=aaspaas_admin',
      'POSTGRES_DB=aaspaas',
      `POSTGRES_PASSWORD=${adminPassword}`,
      `DATABASE_APP_PASSWORD=${appPassword}`,
      `DATABASE_URL=postgresql://aaspaas_app:${appPassword}@127.0.0.1:5433/aaspaas`,
      `DATABASE_ADMIN_URL=postgresql://aaspaas_admin:${adminPassword}@127.0.0.1:5433/aaspaas`,
      '',
    ].join('\n'),
    { mode: 0o600, flag: 'wx' },
  );
  console.log('Created .env with separate random local database passwords.');
}

await chmod(new URL('infra/postgres/10-create-app-role.sh', root), 0o755);
console.log(`Workspace: ${fileURLToPath(root)}`);
console.log('Next: npm run db:up, then npm run db:migrate, then npm run dev.');
