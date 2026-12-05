import {
  Body,
  Controller,
  Get,
  Headers,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
} from '@nestjs/common';
import { Role } from '@casino/shared';
import type { AuthedRequest, AuthUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/current-user.decorator';
import { Roles } from '../auth/roles.decorator';
import { MintDto } from './dto/mint.dto';
import { TransferDto } from './dto/transfer.dto';
import { LedgerService } from './ledger.service';

@Controller('ledger')
export class LedgerController {
  constructor(private readonly ledgerService: LedgerService) {}

  @Roles(Role.SUPERADMIN)
  @Post('mint')
  mint(
    @CurrentUser() actor: AuthUser,
    @Body() dto: MintDto,
    @Headers('idempotency-key') idempotencyKey: string | undefined,
    @Req() req: AuthedRequest,
  ) {
    return this.ledgerService.mint(actor, dto, idempotencyKey, req.ip);
  }

  @Roles(Role.ADMIN)
  @Post('give')
  give(
    @CurrentUser() actor: AuthUser,
    @Body() dto: TransferDto,
    @Headers('idempotency-key') idempotencyKey: string | undefined,
    @Req() req: AuthedRequest,
  ) {
    return this.ledgerService.give(actor, dto, idempotencyKey, req.ip);
  }

  @Roles(Role.ADMIN)
  @Post('reclaim')
  reclaim(
    @CurrentUser() actor: AuthUser,
    @Body() dto: TransferDto,
    @Headers('idempotency-key') idempotencyKey: string | undefined,
    @Req() req: AuthedRequest,
  ) {
    return this.ledgerService.reclaim(actor, dto, idempotencyKey, req.ip);
  }

  // Any logged-in role can see their own balance and passbook
  @Get('me')
  me(@CurrentUser() actor: AuthUser) {
    return this.ledgerService.me(actor);
  }

  @Roles(Role.SUPERADMIN, Role.ADMIN)
  @Get('users/:id/history')
  history(
    @CurrentUser() actor: AuthUser,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.ledgerService.history(actor, id);
  }

  @Roles(Role.SUPERADMIN)
  @Get('integrity')
  integrity() {
    return this.ledgerService.integrity();
  }
}