import { Controller, Get, Post, Body, Param, Query, Req, Res, ParseUUIDPipe } from '@nestjs/common';
import type { Request, Response } from 'express';
import { AccountAccess } from '../auth/account-access.service.js';
import { ModerationService } from './moderation.service.js';
@Controller()
export class ModerationController {
  constructor(
    private readonly access: AccountAccess,
    private readonly moderation: ModerationService,
  ) {}
  @Post('reports') async report(
    @Body() body: unknown,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    res.setHeader('Cache-Control', 'no-store');
    const user = await this.access.require(req, true);
    return this.moderation.report(user.id, body);
  }
  @Get('moderation/access') async capability(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    res.setHeader('Cache-Control', 'no-store');
    const user = await this.access.require(req);
    return this.moderation.access(user.id);
  }
  @Get('moderation/reports') async list(
    @Query() query: unknown,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    res.setHeader('Cache-Control', 'no-store');
    const user = await this.access.require(req);
    return this.moderation.list(user.id, query);
  }
  @Post('moderation/reports/:id/review') async review(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() body: unknown,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    res.setHeader('Cache-Control', 'no-store');
    const user = await this.access.require(req, true);
    return this.moderation.review(user.id, id, body);
  }
}
