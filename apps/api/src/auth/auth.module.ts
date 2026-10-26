import { AccountDeletionService } from './account-deletion.service.js';
import { AccountAccess } from './account-access.service.js';
import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module.js';
import { AuthController } from './auth.controller.js';
import { AuthRepository } from './auth.repository.js';
import { AuthService } from './auth.service.js';
import { GoogleService } from './google.service.js';

@Module({
  imports: [DatabaseModule],
  controllers: [AuthController],
  providers: [AuthRepository, AuthService, GoogleService, AccountAccess, AccountDeletionService],
  exports: [AccountAccess],
})
export class AuthModule {}
