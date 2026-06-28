import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { CreateProductDto, UpdateProductDto } from '@stok/shared';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class ProductsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateProductDto) {
    const exists = await this.prisma.product.findUnique({ where: { sku: dto.sku } });
    if (exists) {
      throw new ConflictException('Bu SKU ile kayıtlı ürün zaten var');
    }
    return this.prisma.product.create({
      data: {
        sku: dto.sku,
        name: dto.name,
        unitPrice: dto.unitPrice,
        defaultVatRate: dto.defaultVatRate,
        stockQuantity: dto.stockQuantity ?? 0,
      },
    });
  }

  findAll(search?: string) {
    const where: Prisma.ProductWhereInput | undefined = search
      ? {
          OR: [
            { name: { contains: search, mode: 'insensitive' } },
            { sku: { contains: search, mode: 'insensitive' } },
          ],
        }
      : undefined;
    return this.prisma.product.findMany({ where, orderBy: { name: 'asc' }, take: 300 });
  }

  async findOne(id: string) {
    const product = await this.prisma.product.findUnique({ where: { id } });
    if (!product) {
      throw new NotFoundException('Ürün bulunamadı');
    }
    return product;
  }

  async update(id: string, dto: UpdateProductDto) {
    await this.findOne(id);
    return this.prisma.product.update({ where: { id }, data: dto });
  }
}
