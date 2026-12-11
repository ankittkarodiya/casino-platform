import { Body, Controller, Get, HttpCode, Post } from '@nestjs/common';
import { Role } from '@casino/shared';
import type { AuthUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/current-user.decorator';
import { Roles } from '../auth/roles.decorator';
import { StartHopDto } from './dto/start-hop.dto';
import { HopService } from './hop.service';

@Controller('hop')
export class HopController {
  constructor(private readonly hop: HopService) {}

  @Roles(Role.PLAYER)
  @Get('active')
  active(@CurrentUser() user: AuthUser) {
    return this.hop.active(user);
  }

  @Roles(Role.PLAYER)
  @Post('start')
  start(@CurrentUser() user: AuthUser, @Body() dto: StartHopDto) {
    return this.hop.start(user, dto);
  }

  @Roles(Role.PLAYER)
  @Post('step')
  @HttpCode(200)
  step(@CurrentUser() user: AuthUser) {
    return this.hop.step(user);
  }

  @Roles(Role.PLAYER)
  @Post('cashout')
  @HttpCode(200)
  cashout(@CurrentUser() user: AuthUser) {
    return this.hop.cashout(user);
  }
}