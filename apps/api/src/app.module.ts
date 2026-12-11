import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AuthModule } from './auth/auth.module';
import { CrashModule } from './crash/crash.module';
import { DatabaseModule } from './database/database.module';
import { GamesModule } from './games/games.module';
import { HouseModule } from './house/house.module';
import { LedgerModule } from './ledger/ledger.module';
import { ReportsModule } from './reports/reports.module';
import { SystemModule } from './system/system.module';
import { UsersModule } from './users/users.module';
import { HopModule } from './hop/hop.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, envFilePath: '.env' }),
    DatabaseModule,
    HouseModule,
    AuthModule,
    UsersModule,
    LedgerModule,
    GamesModule,
    CrashModule,
    HopModule,
    ReportsModule,
    SystemModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}