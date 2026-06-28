import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import { createSalesOrderSchema, CreateSalesOrderDto, Role } from '@stok/shared';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { SalesService } from './sales.service';

@Controller('sales')
export class SalesController {
  constructor(private readonly sales: SalesService) {}

  @Post()
  @Roles(Role.ADMIN, Role.FINANCE, Role.SALES)
  create(
    @Body(new ZodValidationPipe(createSalesOrderSchema)) dto: CreateSalesOrderDto,
    @CurrentUser('sub') userId: string,
  ) {
    return this.sales.createOrder(dto, userId);
  }

  @Get()
  @Roles(Role.ADMIN, Role.FINANCE, Role.SALES)
  list(@Query('customerId') customerId?: string) {
    return this.sales.list(customerId);
  }
}
