import { Controller, Get, Query } from '@nestjs/common';
import { Role } from '@casino/shared';
import type { AuthUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/current-user.decorator';
import { Roles } from '../auth/roles.decorator';
import { ReportQueryDto } from './dto/report-query.dto';
import { ReportsService } from './reports.service';

@Controller('reports')
export class ReportsController {
  constructor(private readonly reports: ReportsService) {}

  @Roles(Role.SUPERADMIN, Role.ADMIN)
  @Get('summary')
  summary(@CurrentUser() actor: AuthUser, @Query() q: ReportQueryDto) {
    const s = this.reports.scope(actor, q.adminId, q.days);
    return this.reports.summary(s.since, s.adminId);
  }

  @Roles(Role.SUPERADMIN, Role.ADMIN)
  @Get('by-game')
  byGame(@CurrentUser() actor: AuthUser, @Query() q: ReportQueryDto) {
    const s = this.reports.scope(actor, q.adminId, q.days);
    return this.reports.byGame(s.since, s.adminId);
  }

  @Roles(Role.SUPERADMIN, Role.ADMIN)
  @Get('daily')
  daily(@CurrentUser() actor: AuthUser, @Query() q: ReportQueryDto) {
    const s = this.reports.scope(actor, q.adminId, q.days);
    return this.reports.daily(s.since, s.adminId);
  }

  @Roles(Role.SUPERADMIN, Role.ADMIN)
  @Get('players')
  players(@CurrentUser() actor: AuthUser, @Query() q: ReportQueryDto) {
    const s = this.reports.scope(actor, q.adminId, q.days);
    return this.reports.players(s.since, s.adminId);
  }

  @Roles(Role.SUPERADMIN)
  @Get('admins')
  admins(@CurrentUser() actor: AuthUser, @Query() q: ReportQueryDto) {
    const s = this.reports.scope(actor, undefined, q.days);
    return this.reports.admins(s.since);
  }

  @Roles(Role.SUPERADMIN)
  @Get('economy')
  economy() {
    return this.reports.economy();
  }
}
