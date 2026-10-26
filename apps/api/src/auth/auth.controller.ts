import {
  Body,
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Req,
  Res,
  BadRequestException,
  ForbiddenException,
  UnauthorizedException,
  HttpCode,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request, Response } from 'express';
import { parse } from 'cookie';
import { timingSafeEqual } from 'node:crypto';
import { pilotProfileInputSchema, type SessionResponse } from '@aaspaas/contracts';
import type { Environment } from '../config/environment.js';
import { AuthService, validToken } from './auth.service.js';
import { AccountDeletionService } from './account-deletion.service.js';
import { AuthRepository } from './auth.repository.js';
import { hashToken } from './google.service.js';

@Controller('auth')
export class AuthController {
  private readonly secure: boolean;
  private readonly webOrigin: string;
  private readonly cookieName: string;
  private readonly loginCookieName: string;
  constructor(
    private readonly auth: AuthService,
    private readonly repository: AuthRepository,
    private readonly deletion: AccountDeletionService,
    config: ConfigService<Environment, true>,
  ) {
    this.secure = config.get('NODE_ENV', { infer: true }) === 'production';
    this.webOrigin = new URL(config.get('WEB_ORIGIN', { infer: true })).origin;
    this.cookieName = this.secure ? '__Host-aaspaas_session' : 'aaspaas_session';
    this.loginCookieName = this.secure ? '__Host-aaspaas_login' : 'aaspaas_login';
  }
  private cookies(req: Request) {
    return parse(req.headers.cookie ?? '');
  }
  private options(maxAge: number) {
    return { httpOnly: true, secure: this.secure, sameSite: 'lax' as const, path: '/', maxAge };
  }
  private noStore(res: Response) {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Pragma', 'no-cache');
  }
  private async requireWrite(req: Request) {
    if (req.get('origin') !== this.webOrigin)
      throw new ForbiddenException('Request origin is not allowed.');
    const token = this.cookies(req)[this.cookieName];
    const session = await this.auth.session(token);
    if (!session || !validToken(token)) throw new UnauthorizedException('Please sign in again.');
    const csrf = req.get('x-csrf-token');
    if (!validToken(csrf) || !timingSafeEqual(Buffer.from(csrf), Buffer.from(session.csrfToken)))
      throw new ForbiddenException('Please reload and try again.');
    return { ...session, token };
  }
  @Get('session')
  async session(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<SessionResponse> {
    this.noStore(res);
    const session = await this.auth.session(this.cookies(req)[this.cookieName]);
    return {
      googleConfigured: this.auth.google.configured,
      user: session?.user ?? null,
      csrfToken: session?.csrfToken ?? null,
    };
  }
  @Get('google')
  async google(@Req() req: Request, @Res() res: Response) {
    this.noStore(res);
    // Keep OAuth browser cookies on the configured callback host, including local
    // localhost vs 127.0.0.1. Never trust a user-provided return URL.
    const callback = new URL(this.auth.google.redirectUri);
    if (req.get('host') !== callback.host)
      return res.redirect(302, `${callback.origin}/api/auth/google`);
    try {
      const login = await this.auth.startLogin(req.ip ?? 'unknown');
      res.cookie(this.loginCookieName, login.browser, this.options(600_000));
      return res.redirect(302, login.url);
    } catch (error) {
      if (error instanceof ServiceUnavailableException)
        return res.redirect(302, `${this.webOrigin}/?auth=unavailable`);
      throw error;
    }
  }
  @Get('google/callback')
  async callback(@Req() req: Request, @Res() res: Response) {
    this.noStore(res);
    const cookies = this.cookies(req);
    res.clearCookie(this.loginCookieName, this.options(0));
    try {
      const token = await this.auth.finishLogin(
        req.query.state,
        req.query.code,
        cookies[this.loginCookieName],
        cookies[this.cookieName],
      );
      res.cookie(this.cookieName, token, this.options(7 * 86400_000));
      return res.redirect(302, `${this.webOrigin}/`);
    } catch {
      // Never leak Google authorization codes, provider errors, DB details or tokens.
      return res.redirect(302, `${this.webOrigin}/?auth=failed`);
    }
  }
  @Put('profile')
  async profile(
    @Req() req: Request,
    @Body() body: unknown,
    @Res({ passthrough: true }) res: Response,
  ): Promise<SessionResponse> {
    this.noStore(res);
    const session = await this.requireWrite(req);
    const candidate =
      body && typeof body === 'object' && !Array.isArray(body)
        ? { ...body, birthDate: 'birthDate' in body ? body.birthDate : session.user.birthDate }
        : body;
    const parsed = pilotProfileInputSchema.safeParse(candidate);
    if (!parsed.success)
      throw new BadRequestException(
        'Enter your name, town/village, district and at least one distinct interest. A valid date of birth showing you are 18 or older is required.',
      );
    try {
      await this.repository.saveProfile(session.user.id, parsed.data);
    } catch (error) {
      if (error instanceof BadRequestException) throw error;
      throw new ServiceUnavailableException('Your profile could not be saved. Please try again.');
    }
    const updated = await this.auth.session(session.token);
    if (!updated) throw new UnauthorizedException('Please sign in again.');
    return { googleConfigured: this.auth.google.configured, ...updated };
  }
  @Post('logout')
  @HttpCode(204)
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    this.noStore(res);
    const session = await this.requireWrite(req);
    try {
      await this.repository.deleteSession(hashToken(session.token));
    } catch {
      throw new ServiceUnavailableException('Could not sign out. Please try again.');
    }
    res.clearCookie(this.cookieName, this.options(0));
  }
  @Get('account/deletion')
  async deletionPreview(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    this.noStore(res);
    const session = await this.auth.session(this.cookies(req)[this.cookieName]);
    if (!session) throw new UnauthorizedException('Please sign in again.');
    return this.deletion.preview(session.user.id, session.csrfToken);
  }
  @Delete('account')
  @HttpCode(204)
  async deleteAccount(
    @Req() req: Request,
    @Body() body: unknown,
    @Res({ passthrough: true }) res: Response,
  ) {
    this.noStore(res);
    const session = await this.requireWrite(req);
    await this.deletion.remove(session.user.id, session.csrfToken, body);
    res.clearCookie(this.cookieName, this.options(0));
    res.clearCookie(this.loginCookieName, this.options(0));
  }
}
