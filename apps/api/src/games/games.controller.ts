import { Body, Controller, Get, Headers, Post, Query } from '@nestjs/common';
import { Role } from '@casino/shared';
import type { AuthUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/current-user.decorator';
import { Roles } from '../auth/roles.decorator';
import { CoinflipDto } from './dto/coinflip.dto';
import { DiceDto } from './dto/dice.dto';
import { LimboDto } from './dto/limbo.dto';
import { RouletteDto } from './dto/roulette.dto';
import { SlotsDto } from './dto/slots.dto';
import { GamesService } from './games.service';

import { HistoryQueryDto } from './dto/history-query.dto';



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
  @Post('limbo')
  limbo(
    @CurrentUser() user: AuthUser,
    @Body() dto: LimboDto,
    @Headers('idempotency-key') idempotencyKey: string | undefined,
  ) {
    return this.gamesService.limbo(user, dto, idempotencyKey);
  }

  @Roles(Role.PLAYER)
  @Post('roulette')
  roulette(
    @CurrentUser() user: AuthUser,
    @Body() dto: RouletteDto,
    @Headers('idempotency-key') idempotencyKey: string | undefined,
  ) {
    return this.gamesService.roulette(user, dto, idempotencyKey);
  }

  @Roles(Role.PLAYER)
  @Post('slots')
  slots(
    @CurrentUser() user: AuthUser,
    @Body() dto: SlotsDto,
    @Headers('idempotency-key') idempotencyKey: string | undefined,
  ) {
    return this.gamesService.slots(user, dto, idempotencyKey);
  }

  @Roles(Role.PLAYER)
  @Get('history')
  history(@CurrentUser() user: AuthUser, @Query() q: HistoryQueryDto) {
    return this.gamesService.history(user, {
      game: q.game,
      limit: q.limit ?? 10,
      offset: q.offset ?? 0,
    });
  }

}