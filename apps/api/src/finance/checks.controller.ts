import { Body, Controller, Get, Param, Patch, Query } from '@nestjs/common';
import { checkStatusUpdateSchema, CheckStatusUpdateDto, Role } from '@stok/shared';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { ChecksService } from './checks.service';

@Controller('finance/checks')
export class ChecksController {
  constructor(private readonly checks: ChecksService) {}

  @Get()
  @Roles(Role.ADMIN, Role.FINANCE)
  list(@Query('status') status?: string) {
    return this.checks.list(status);
  }

  @Patch(':id/status')
  @Roles(Role.ADMIN, Role.FINANCE)
  updateStatus(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(checkStatusUpdateSchema)) dto: CheckStatusUpdateDto,
    @CurrentUser('sub') userId: string,
  ) {
    return this.checks.updateStatus(id, dto.status, userId);
  }
}
