import { Module } from '@nestjs/common';
import { CrashModule } from '../crash/crash.module';
import { SystemController } from './system.controller';
import { SystemService } from './system.service';

@Module({
  imports: [CrashModule], // for the game engine's status
  controllers: [SystemController],
  providers: [SystemService],
})
export class SystemModule {}