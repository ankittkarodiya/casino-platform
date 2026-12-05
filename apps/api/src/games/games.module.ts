import { Module } from '@nestjs/common';
import { FairController } from './fair.controller';
import { FairService } from './fair.service';
import { GamesController } from './games.controller';
import { GamesService } from './games.service';

@Module({
  controllers: [GamesController, FairController],
  providers: [GamesService, FairService],
})
export class GamesModule {}