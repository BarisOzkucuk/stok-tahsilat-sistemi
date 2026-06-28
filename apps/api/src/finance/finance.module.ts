import { Module } from '@nestjs/common';
import { LedgerModule } from '../ledger/ledger.module';
import { CollectionsService } from './collections.service';
import { CollectionsController } from './collections.controller';
import { ChecksService } from './checks.service';
import { ChecksController } from './checks.controller';

@Module({
  imports: [LedgerModule],
  providers: [CollectionsService, ChecksService],
  controllers: [CollectionsController, ChecksController],
  exports: [CollectionsService, ChecksService],
})
export class FinanceModule {}
