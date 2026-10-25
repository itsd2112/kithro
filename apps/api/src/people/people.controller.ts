import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Param,
  Query,
  Body,
  Req,
  Res,
  ParseUUIDPipe,
  BadRequestException,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { sendMessageSchema } from '@aaspaas/contracts';
import { AccountAccess } from '../auth/account-access.service.js';
import { PeopleService } from './people.service.js';
@Controller()
export class PeopleController {
  constructor(
    private readonly access: AccountAccess,
    private readonly people: PeopleService,
  ) {}
  private noStore(res: Response) {
    res.setHeader('Cache-Control', 'no-store');
  }
  @Get('people') async discover(
    @Req() req: Request,
    @Query() query: unknown,
    @Res({ passthrough: true }) res: Response,
  ) {
    this.noStore(res);
    const u = await this.access.require(req);
    return this.people.discover(u.id, query);
  }
  @Post('people/:id/request') async request(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    this.noStore(res);
    const u = await this.access.require(req, true);
    return this.people.request(u.id, id.toLowerCase());
  }
  @Get('connections') async list(
    @Req() req: Request,
    @Query() query: unknown,
    @Res({ passthrough: true }) res: Response,
  ) {
    this.noStore(res);
    const u = await this.access.require(req);
    return this.people.list(u.id, query);
  }
  @Get('connections/blocked') async blocked(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    this.noStore(res);
    const u = await this.access.require(req);
    return this.people.blocked(u.id);
  }
  @Put('connections/:id/accept') async accept(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    return this.act(req, res, id, 'accept');
  }
  @Post('connections/:id/decline') async decline(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    return this.act(req, res, id, 'decline');
  }
  @Delete('connections/:id/request') async cancel(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    return this.act(req, res, id, 'cancel');
  }
  @Delete('connections/:id') async remove(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    return this.act(req, res, id, 'remove');
  }
  private async act(
    req: Request,
    res: Response,
    id: string,
    action: 'accept' | 'decline' | 'cancel' | 'remove',
  ) {
    this.noStore(res);
    const u = await this.access.require(req, true);
    return this.people.action(u.id, id, action);
  }
  @Put('people/:id/block') async block(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    this.noStore(res);
    const u = await this.access.require(req, true);
    return this.people.block(u.id, id.toLowerCase(), true);
  }
  @Delete('people/:id/block') async unblock(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    this.noStore(res);
    const u = await this.access.require(req, true);
    return this.people.block(u.id, id.toLowerCase(), false);
  }
  @Get('connections/:id/messages') async messages(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Req() req: Request,
    @Query() query: unknown,
    @Res({ passthrough: true }) res: Response,
  ) {
    this.noStore(res);
    const u = await this.access.require(req);
    return this.people.messages(u.id, id, query);
  }
  @Post('connections/:id/messages') async send(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Req() req: Request,
    @Body() body: unknown,
    @Res({ passthrough: true }) res: Response,
  ) {
    this.noStore(res);
    const u = await this.access.require(req, true);
    const parsed = sendMessageSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException('Write a message of 1–2000 characters.');
    return this.people.send(u.id, id, parsed.data);
  }
}
