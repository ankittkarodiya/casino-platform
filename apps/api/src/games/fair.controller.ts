import { Body, Controller, Get, HttpCode, Post } from '@nestjs/common';
import { Role } from '@casino/shared';
import type { AuthUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/current-user.decorator';
import { Roles } from '../auth/roles.decorator';
import { RotateSeedDto } from './dto/rotate-seed.dto';
import { VerifyDto } from './dto/verify.dto';
import { FairService } from './fair.service';

@Controller('fair')
export class FairController {
  constructor(private readonly fairService: FairService) {}

  @Roles(Role.PLAYER)
  @Get('seed')
  seed(@CurrentUser() user: AuthUser) {
    return this.fairService.getActive(user.id);
  }

  @Roles(Role.PLAYER)
  @Post('rotate')
  @HttpCode(200)
  rotate(@CurrentUser() user: AuthUser, @Body() dto: RotateSeedDto) {
    return this.fairService.rotate(user.id, dto.clientSeed);
  }

  @Roles(Role.PLAYER)
  @Get('revealed')
  revealed(@CurrentUser() user: AuthUser) {
    return this.fairService.revealed(user.id);
  }

  // A calculator anyone logged in can use to double-check a result
  @Post('verify')
  @HttpCode(200)
  verify(@Body() dto: VerifyDto) {
    return this.fairService.verify(dto);
  }
}