import { Controller, Get } from '@nestjs/common';
import { Role } from '@casino/shared';
import { Roles } from '../auth/roles.decorator';
import { SystemService } from './system.service';

@Controller('system')
export class SystemController {
  constructor(private readonly system: SystemService) {}

  @Roles(Role.SUPERADMIN)
  @Get('status')
  status() {
    return this.system.status();
  }
}