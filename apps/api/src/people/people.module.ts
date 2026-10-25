import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { DatabaseModule } from '../database/database.module.js';
import { PeopleController } from './people.controller.js';
import { PeopleService } from './people.service.js';
@Module({
  imports: [AuthModule, DatabaseModule],
  controllers: [PeopleController],
  providers: [PeopleService],
})
export class PeopleModule {}
