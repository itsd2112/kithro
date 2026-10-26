import { RetentionService } from './retention.service.js';
import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { DatabaseModule } from '../database/database.module.js';
import { ModerationService } from './moderation.service.js';
import { ModerationController } from './moderation.controller.js';
@Module({
  imports: [AuthModule, DatabaseModule],
  controllers: [ModerationController],
  providers: [ModerationService, RetentionService],
})
export class ModerationModule {}
