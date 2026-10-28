// Migrations run as a separate operator action, never inside the API service.
import { fileURLToPath } from 'node:url';
import { Pool } from 'pg';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';

if (!process.env.DATABASE_ADMIN_URL?.match(/^postgres(?:ql)?:\/\//)) {
  console.error('DATABASE_ADMIN_URL must be set for the migration.');
  process.exit(1);
}
const pool = new Pool({ connectionString: process.env.DATABASE_ADMIN_URL, max: 1 });
try {
  await migrate(drizzle(pool), {
    migrationsFolder: fileURLToPath(new URL('../apps/api/drizzle/', import.meta.url)),
  });
  console.log('Database migrations applied.');
} catch {
  console.error('Migration failed. Check the database connection and migration logs securely.');
  process.exitCode = 1;
} finally {
  await pool.end();
}
