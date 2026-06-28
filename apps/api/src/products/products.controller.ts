import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import {
  createProductSchema,
  CreateProductDto,
  Role,
  updateProductSchema,
  UpdateProductDto,
} from '@stok/shared';
import { Roles } from '../common/decorators/roles.decorator';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { ProductsService } from './products.service';

@Controller('products')
export class ProductsController {
  constructor(private readonly products: ProductsService) {}

  @Post()
  @Roles(Role.ADMIN)
  create(@Body(new ZodValidationPipe(createProductSchema)) dto: CreateProductDto) {
    return this.products.create(dto);
  }

  @Get()
  @Roles(Role.ADMIN, Role.FINANCE, Role.SALES)
  findAll(@Query('search') search?: string) {
    return this.products.findAll(search);
  }

  @Get(':id')
  @Roles(Role.ADMIN, Role.FINANCE, Role.SALES)
  findOne(@Param('id') id: string) {
    return this.products.findOne(id);
  }

  @Patch(':id')
  @Roles(Role.ADMIN)
  update(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updateProductSchema)) dto: UpdateProductDto,
  ) {
    return this.products.update(id, dto);
  }
}
