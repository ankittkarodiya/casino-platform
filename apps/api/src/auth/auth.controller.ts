import { Body, Controller, Get, HttpCode, Post } from '@nestjs/common';
import { AuthService } from './auth.service';
import type { AuthUser } from './auth.types';
import { CurrentUser } from './current-user.decorator';
import { LoginDto } from './dto/login.dto';
import { Public } from './public.decorator';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  // Players and admins. Superadmin accounts are refused here on purpose.
  @Public()
  @Post('login')
  @HttpCode(200)
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto.username, dto.password, 'public');
  }

  // The owner's own sign-in. Only superadmin accounts work here.
  @Public()
  @Post('superadmin/login')
  @HttpCode(200)
  superadminLogin(@Body() dto: LoginDto) {
    return this.authService.login(dto.username, dto.password, 'superadmin');
  }

  @Get('me')
  me(@CurrentUser() user: AuthUser) {
    return user;
  }

  @Post('logout')
  @HttpCode(200)
  logout(@CurrentUser() user: AuthUser) {
    return this.authService.logout(user.id);
  }
}