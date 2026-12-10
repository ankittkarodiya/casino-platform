import { Controller, Get, Query } from '@nestjs/common';
import { Role } from '@casino/shared';
import type { AuthUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/current-user.decorator';
import { Roles } from '../auth/roles.decorator';
import { FeedQueryDto, PageQueryDto } from './dto/feed-query.dto';
import { FeedService } from './feed.service';

const TYPES_BY_KIND = {
  credits: ['mint', 'transfer'],
  games: ['bet', 'win', 'refund'],
  all: ['mint', 'transfer', 'bet', 'win', 'refund', 'adjustment'],
};

@Controller('reports')
export class FeedController {
  constructor(private readonly feed: FeedService) {}

  // Superadmin: everything, or one admin's group with ?adminId=...
  // An admin always sees only their own movements and their players'.
  @Roles(Role.SUPERADMIN, Role.ADMIN)
  @Get('transactions')
  transactions(@CurrentUser() actor: AuthUser, @Query() q: FeedQueryDto) {
    return this.feed.transactions({
      adminId: actor.role === 'admin' ? actor.id : (q.adminId ?? null),
      types: q.type ? [q.type] : TYPES_BY_KIND[q.kind ?? 'all'],
      limit: q.limit ?? 20,
      offset: q.offset ?? 0,
    });
  }

  // The groups shown on the superadmin's Transactions page
  @Roles(Role.SUPERADMIN)
  @Get('transaction-groups')
  groups() {
    return this.feed.groups();
  }

  @Roles(Role.SUPERADMIN)
  @Get('audit')
  audit(@Query() q: PageQueryDto) {
    return this.feed.audit(q.limit ?? 20, q.offset ?? 0);
  }

  // Wallet statement (every chip movement)
  @Roles(Role.PLAYER)
  @Get('my-activity')
  myActivity(@CurrentUser() actor: AuthUser, @Query() q: PageQueryDto) {
    return this.feed.myActivity(actor.id, q.limit ?? 20, q.offset ?? 0);
  }

  // One row per game played
  @Roles(Role.PLAYER)
  @Get('my-rounds')
  myRounds(@CurrentUser() actor: AuthUser, @Query() q: PageQueryDto) {
    return this.feed.myRounds(actor.id, q.limit ?? 20, q.offset ?? 0);
  }

  @Roles(Role.PLAYER)
  @Get('my-stats')
  myStats(@CurrentUser() actor: AuthUser) {
    return this.feed.myStats(actor.id);
  }
}