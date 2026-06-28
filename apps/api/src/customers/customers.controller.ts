import { Body, Controller, Delete, Get, Param, Patch, Post, Put, Query } from '@nestjs/common';
import {
  createCustomerSchema,
  CreateCustomerDto,
  pricingRuleSchema,
  PricingRuleDto,
  Role,
  updateCustomerSchema,
  UpdateCustomerDto,
} from '@stok/shared';
import { Roles } from '../common/decorators/roles.decorator';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { CustomersService } from './customers.service';

@Controller('customers')
export class CustomersController {
  constructor(private readonly customers: CustomersService) {}

  @Post()
  @Roles(Role.ADMIN)
  create(@Body(new ZodValidationPipe(createCustomerSchema)) dto: CreateCustomerDto) {
    return this.customers.create(dto);
  }

  @Get()
  @Roles(Role.ADMIN, Role.FINANCE, Role.SALES)
  findAll(@Query('search') search?: string) {
    return this.customers.findAll(search);
  }

  @Get(':id')
  @Roles(Role.ADMIN, Role.FINANCE)
  findOne(@Param('id') id: string) {
    return this.customers.findOne(id);
  }

  @Patch(':id')
  @Roles(Role.ADMIN)
  update(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updateCustomerSchema)) dto: UpdateCustomerDto,
  ) {
    return this.customers.update(id, dto);
  }

  @Put(':id/pricing-rule')
  @Roles(Role.ADMIN)
  setPricingRule(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(pricingRuleSchema)) dto: PricingRuleDto,
  ) {
    return this.customers.setPricingRule(id, dto);
  }

  @Delete(':id')
  @Roles(Role.ADMIN)
  remove(@Param('id') id: string) {
    return this.customers.remove(id);
  }
}
