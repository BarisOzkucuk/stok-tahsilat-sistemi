import { Module } from '@nestjs/common';
import { LedgerModule } from '../ledger/ledger.module';
import { DashboardService } from './dashboard.service';
import { DashboardController } from './dashboard.controller';

@Module({
  imports: [LedgerModule],
  providers: [DashboardService],
  controllers: [DashboardController],
})
export class DashboardModule {}
