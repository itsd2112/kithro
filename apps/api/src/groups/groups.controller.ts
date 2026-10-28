import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
  Req,
  Res,
  ParseUUIDPipe,
  BadRequestException,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { createGroupInputSchema } from '@aaspaas/contracts';
import { AccountAccess } from '../auth/account-access.service.js';
import { GroupsService } from './groups.service.js';
@Controller('groups')
export class GroupsController {
  constructor(
    private readonly access: AccountAccess,
    private readonly groups: GroupsService,
  ) {}
  private noStore(res: Response) {
    res.setHeader('Cache-Control', 'no-store');
  }
  @Get() async list(
    @Query() query: unknown,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    this.noStore(res);
    const session = await this.access.optional(req);
    return this.groups.list(query, session?.user.id ?? null);
  }
  @Get('mine') async mine(
    @Query() query: unknown,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    this.noStore(res);
    const user = await this.access.require(req);
    return this.groups.list(query, user.id, true);
  }
  @Get('recommended') async recommended(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    this.noStore(res);
    const user = await this.access.require(req);
    return this.groups.recommended(user);
  }
  @Get(':id') async detail(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    this.noStore(res);
    const session = await this.access.optional(req);
    return this.groups.get(id, session?.user.id ?? null);
  }
  @Post() async create(
    @Body() body: unknown,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    this.noStore(res);
    const user = await this.access.require(req, true);
    const parsed = createGroupInputSchema.safeParse(body);
    if (!parsed.success)
      throw new BadRequestException(
        'Enter a group name, purpose, interest, town/village and district.',
      );
    return this.groups.create(user.id, parsed.data);
  }
  @Put(':id/membership') async join(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    this.noStore(res);
    const user = await this.access.require(req, true);
    return this.groups.membership(id, user.id, true);
  }
  @Delete(':id/membership') async leave(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    this.noStore(res);
    const user = await this.access.require(req, true);
    return this.groups.membership(id, user.id, false);
  }
  @Get(':id/messages') async messages(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Query() query: unknown,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    this.noStore(res);
    const user = await this.access.require(req);
    return this.groups.messages(id, user.id, query);
  }
  @Post(':id/messages') async sendMessage(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() body: unknown,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    this.noStore(res);
    const user = await this.access.require(req, true);
    return this.groups.sendMessage(id, user.id, body);
  }
}
