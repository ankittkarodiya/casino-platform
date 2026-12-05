import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Req,
} from '@nestjs/common';
import { Role } from '@casino/shared';
import type { AuthedRequest, AuthUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/current-user.decorator';
import { Roles } from '../auth/roles.decorator';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateStatusDto } from './dto/update-status.dto';
import { UsersService } from './users.service';

@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Roles(Role.SUPERADMIN)
  @Post('admins')
  createAdmin(
    @CurrentUser() actor: AuthUser,
    @Body() dto: CreateUserDto,
    @Req() req: AuthedRequest,
  ) {
    return this.usersService.createUser(actor, dto, 'admin', req.ip);
  }

  @Roles(Role.ADMIN)
  @Post('players')
  createPlayer(
    @CurrentUser() actor: AuthUser,
    @Body() dto: CreateUserDto,
    @Req() req: AuthedRequest,
  ) {
    return this.usersService.createUser(actor, dto, 'player', req.ip);
  }

  @Roles(Role.SUPERADMIN, Role.ADMIN)
  @Get()
  list(@CurrentUser() actor: AuthUser) {
    return this.usersService.list(actor);
  }

  @Roles(Role.SUPERADMIN, Role.ADMIN)
  @Patch(':id/status')
  setStatus(
    @CurrentUser() actor: AuthUser,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateStatusDto,
    @Req() req: AuthedRequest,
  ) {
    return this.usersService.setStatus(actor, id, dto.status, req.ip);
  }
}