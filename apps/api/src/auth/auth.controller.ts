import { Body, Controller, Get, HttpCode, Post } from '@nestjs/common';
import { Role } from '@casino/shared';
import { AuthService } from './auth.service';
import type { AuthUser } from './auth.types';
import { CurrentUser } from './current-user.decorator';
import { LoginDto } from './dto/login.dto';
import { Public } from './public.decorator';
import { Roles } from './roles.decorator';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Post('login')
  @HttpCode(200)
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto.username, dto.password);
  }

  @Get('me')
  me(@CurrentUser() user: AuthUser) {
    return user;
  }

  // Temporary route to prove role checks work. We'll remove it later.
  @Roles(Role.SUPERADMIN)
  @Get('superadmin-only')
  superadminOnly() {
    return { ok: true, message: 'Welcome, superadmin' };
  }
}