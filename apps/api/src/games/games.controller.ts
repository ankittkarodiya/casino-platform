import { Body, Controller, Get, Headers, Post } from '@nestjs/common';
import { Role } from '@casino/shared';
import type { AuthUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/current-user.decorator';
import { Roles } from '../auth/roles.decorator';
import { CoinflipDto } from './dto/coinflip.dto';
import { DiceDto } from './dto/dice.dto';
import { GamesService } from './games.service';

@Controller('games')
export class GamesController {
  constructor(private readonly gamesService: GamesService) {}

  @Roles(Role.PLAYER)
  @Post('coinflip')
  coinflip(
    @CurrentUser() user: AuthUser,
    @Body() dto: CoinflipDto,
    @Headers('idempotency-key') idempotencyKey: string | undefined,
  ) {
    return this.gamesService.coinflip(user, dto, idempotencyKey);
  }

  @Roles(Role.PLAYER)
  @Post('dice')
  dice(
    @CurrentUser() user: AuthUser,
    @Body() dto: DiceDto,
    @Headers('idempotency-key') idempotencyKey: string | undefined,
  ) {
    return this.gamesService.dice(user, dto, idempotencyKey);
  }

  @Roles(Role.PLAYER)
  @Get('history')
  history(@CurrentUser() user: AuthUser) {
    return this.gamesService.history(user);
  }
}