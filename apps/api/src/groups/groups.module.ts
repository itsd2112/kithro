import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { DatabaseModule } from '../database/database.module.js';
import { GroupsController } from './groups.controller.js';
import { GroupsService } from './groups.service.js';
@Module({
  imports: [AuthModule, DatabaseModule],
  controllers: [GroupsController],
  providers: [GroupsService],
})
export class GroupsModule {}
