import { Body, Controller, Post } from '@nestjs/common';
import {
  cashCollectionSchema,
  CashCollectionDto,
  checkReceiveSchema,
  CheckReceiveDto,
  Role,
} from '@stok/shared';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { CollectionsService } from './collections.service';

@Controller('finance/collections')
export class CollectionsController {
  constructor(private readonly collections: CollectionsService) {}

  @Post('cash')
  @Roles(Role.ADMIN, Role.FINANCE)
  cash(
    @Body(new ZodValidationPipe(cashCollectionSchema)) dto: CashCollectionDto,
    @CurrentUser('sub') userId: string,
  ) {
    return this.collections.cashCollection(dto, userId);
  }

  @Post('check')
  @Roles(Role.ADMIN, Role.FINANCE)
  receiveCheck(
    @Body(new ZodValidationPipe(checkReceiveSchema)) dto: CheckReceiveDto,
    @CurrentUser('sub') userId: string,
  ) {
    return this.collections.receiveCheck(dto, userId);
  }
}
