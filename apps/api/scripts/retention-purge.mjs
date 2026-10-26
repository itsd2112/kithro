import 'reflect-metadata';
import { config } from 'dotenv';
import { fileURLToPath } from 'node:url';
import { ConfigService } from '@nestjs/config';
import { DatabaseService } from '../dist/database/database.service.js';
import { validateEnvironment } from '../dist/config/environment.js';
import { RetentionService } from '../dist/moderation/retention.service.js';
config({ path: fileURLToPath(new URL('../../../.env', import.meta.url)), quiet: true });
const settings = new ConfigService(validateEnvironment(process.env));
const database = new DatabaseService(settings),
  retention = new RetentionService(database, settings);
try {
  let deleted = 0,
    batch;
  do {
    batch = await retention.purge();
    deleted += batch;
  } while (batch === 500);
  console.log(
    `Removed ${deleted} reports past the 90-day retention window, including their review history.`,
  );
} catch {
  console.error('Retention cleanup failed. Check database availability.');
  process.exitCode = 1;
} finally {
  await database.onModuleDestroy();
}
