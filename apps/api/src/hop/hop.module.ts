import { Module } from '@nestjs/common';
import { FairService } from '../games/fair.service';
import { HopController } from './hop.controller';
import { HopService } from './hop.service';

@Module({
  controllers: [HopController],
  providers: [HopService, FairService],
})
export class HopModule {}