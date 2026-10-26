import { Injectable, Logger, type OnModuleInit, type OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { and, lt, inArray, asc } from 'drizzle-orm';
import { DatabaseService } from '../database/database.service.js';
import { reports } from '../database/schema.js';
import type { Environment } from '../config/environment.js';
export const reportRetentionDays = 90;
export const reportRetentionCutoff = () => new Date(Date.now() - reportRetentionDays * 86400_000);
@Injectable()
export class RetentionService implements OnModuleInit, OnModuleDestroy {
  private timer?: ReturnType<typeof setInterval>;
  private running = false;
  private readonly logger = new Logger(RetentionService.name);
  constructor(
    private readonly database: DatabaseService,
    private readonly config: ConfigService<Environment, true>,
  ) {}
  onModuleInit() {
    if (this.config.get('NODE_ENV', { infer: true }) !== 'production') return;
    const run = () => {
      if (this.running) return;
      this.running = true;
      void this.purge()
        .catch(() => this.logger.error('Report retention cleanup failed.'))
        .finally(() => {
          this.running = false;
        });
    };
    run();
    this.timer = setInterval(run, 6 * 60 * 60_000);
    this.timer.unref();
  }
  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }
  async purge(onlyIds?: string[]) {
    if (onlyIds && !onlyIds.length) return 0;
    return this.database.db.transaction(async (tx) => {
      const expired = await tx
        .select({ id: reports.id })
        .from(reports)
        .where(
          and(
            lt(reports.createdAt, reportRetentionCutoff()),
            onlyIds ? inArray(reports.id, onlyIds) : undefined,
          ),
        )
        .orderBy(asc(reports.createdAt), asc(reports.id))
        .limit(500)
        .for('update', { skipLocked: true });
      if (!expired.length) return 0;
      await tx.delete(reports).where(
        inArray(
          reports.id,
          expired.map((r) => r.id),
        ),
      );
      return expired.length;
    });
  }
}
