import { Body, Controller, Get, HttpCode, Post, Query } from '@nestjs/common';
import { Role } from '@casino/shared';
import type { AuthUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/current-user.decorator';
import { Roles } from '../auth/roles.decorator';
import { CrashEngine, type RecentCrash } from './crash.engine';
import { CrashService } from './crash.service';
import { PlaceCrashBetDto } from './dto/place-crash-bet.dto';

import { PageQueryDto } from '../reports/dto/feed-query.dto';



@Controller('crash')
export class CrashController {
  constructor(
    private readonly engine: CrashEngine,
    private readonly crashService: CrashService,
  ) {}

  // Same data the WebSocket sends on connect. Handy for scripts and load tests.
  // The bets list only ever contains the caller's own bet.
  @Get('state')
  state(@CurrentUser() user: AuthUser): {
    phase: string;
    serverNow: number;
    round: {
      roundId: string;
      roundNumber: number;
      serverSeedHash: string;
    } | null;
    bettingEndsAt: number | null;
    startedAt: number | null;
    growthPerMs: number;
    crashPoint: number | null;
    bets: {
      username: string;
      bet: string;
      cashoutX100: number | null;
      payout: string | null;
    }[];
    recent: RecentCrash[];
  } {
    return this.engine.snapshot(user.id);
  }

  @Get('history')
  history() {
    return this.crashService.history();
  }

  @Roles(Role.PLAYER)
  @Get('my-bets')
  myBets(@CurrentUser() user: AuthUser, @Query() q: PageQueryDto) {
    return this.crashService.myBets(user.id, q.limit ?? 10, q.offset ?? 0);
  }

  @Roles(Role.PLAYER)
  @Post('bet')
  bet(@CurrentUser() user: AuthUser, @Body() dto: PlaceCrashBetDto) {
    return this.engine.placeBet(user, dto.bet, dto.autoCashout);
  }

  @Roles(Role.PLAYER)
  @Post('cashout')
  @HttpCode(200)
  cashout(@CurrentUser() user: AuthUser) {
    return this.engine.cashout(user);
  }
}







































// import { Body, Controller, Get, HttpCode, Post } from '@nestjs/common';
// import { Role } from '@casino/shared';
// import type { AuthUser } from '../auth/auth.types';
// import { CurrentUser } from '../auth/current-user.decorator';
// import { Roles } from '../auth/roles.decorator';
// import { CrashEngine, type RecentCrash  } from './crash.engine';
// import { CrashService } from './crash.service';
// import { PlaceCrashBetDto } from './dto/place-crash-bet.dto';

// @Controller('crash')
// export class CrashController {
//   constructor(
//     private readonly engine: CrashEngine,
//     private readonly crashService: CrashService,
//   ) {}

//   // Same data the WebSocket sends on connect. Handy for scripts and load tests.
// //   @Get('state')
// //   state() {
// //     return this.engine.snapshot();
// //   }
// @Get('state')
// state(): {
//   phase: string;
//   serverNow: number;
//   round: {
//     roundId: string;
//     roundNumber: number;
//     serverSeedHash: string;
//   } | null;
//   bettingEndsAt: number | null;
//   startedAt: number | null;
//   growthPerMs: number;
//   crashPoint: number | null;
//   bets: {
//     username: string;
//     bet: string;
//     cashoutX100: number | null;
//     payout: string | null;
//   }[];
//   recent: RecentCrash[];
// } {
//   return this.engine.snapshot();
// }


//   @Get('history')
//   history() {
//     return this.crashService.history();
//   }

//   @Roles(Role.PLAYER)
//   @Get('my-bets')
//   myBets(@CurrentUser() user: AuthUser) {
//     return this.crashService.myBets(user.id);
//   }

//   @Roles(Role.PLAYER)
//   @Post('bet')
//   bet(@CurrentUser() user: AuthUser, @Body() dto: PlaceCrashBetDto) {
//     return this.engine.placeBet(user, dto.bet, dto.autoCashout);
//   }

//   @Roles(Role.PLAYER)
//   @Post('cashout')
//   @HttpCode(200)
//   cashout(@CurrentUser() user: AuthUser) {
//     return this.engine.cashout(user);
//   }
// }