import { Injectable, ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request } from 'express';
import { parse } from 'cookie';
import { timingSafeEqual } from 'node:crypto';
import type { Environment } from '../config/environment.js';
import { AuthService, validToken } from './auth.service.js';

@Injectable()
export class AccountAccess {
  private readonly cookie: string;
  private readonly origin: string;
  constructor(
    private readonly auth: AuthService,
    config: ConfigService<Environment, true>,
  ) {
    this.cookie =
      config.get('NODE_ENV', { infer: true }) === 'production'
        ? '__Host-aaspaas_session'
        : 'aaspaas_session';
    this.origin = new URL(config.get('WEB_ORIGIN', { infer: true })).origin;
  }
  async optional(req: Request) {
    return this.auth.session(parse(req.headers.cookie ?? '')[this.cookie]);
  }
  async require(req: Request, write = false) {
    if (write && req.get('origin') !== this.origin)
      throw new ForbiddenException('Request origin is not allowed.');
    const session = await this.optional(req);
    if (!session) throw new UnauthorizedException('Please sign in again.');
    if (session.user.age === null || session.user.age < 18)
      throw new ForbiddenException(
        'Aaspaas is currently for people aged 18 or older. Complete your date of birth in your profile.',
      );
    if (!session.user.onboarded) throw new ForbiddenException('Complete your profile first.');
    if (write) {
      const token = req.get('x-csrf-token');
      if (
        !validToken(token) ||
        !timingSafeEqual(Buffer.from(token), Buffer.from(session.csrfToken))
      )
        throw new ForbiddenException('Please reload and try again.');
    }
    return session.user;
  }
}
