import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { CrashController } from './crash.controller';
import { CrashEngine } from './crash.engine';
import { CrashGateway } from './crash.gateway';
import { CrashService } from './crash.service';

@Module({
  imports: [AuthModule], // for JwtService, used to verify WebSocket logins
  controllers: [CrashController],
  providers: [CrashEngine, CrashGateway, CrashService],
  exports: [CrashEngine],
})
export class CrashModule {}