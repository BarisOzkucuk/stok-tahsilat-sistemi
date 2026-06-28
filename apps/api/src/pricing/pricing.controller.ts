import { Body, Controller, Post } from '@nestjs/common';
import { quoteSchema, QuoteDto, Role } from '@stok/shared';
import { Roles } from '../common/decorators/roles.decorator';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { PricingService } from './pricing.service';

@Controller('pricing')
export class PricingController {
  constructor(private readonly pricing: PricingService) {}

  /** Satış ekranı sepet önizlemesi: müşteriye özel KDV/iskonto uygulanmış tutarlar. */
  @Post('quote')
  @Roles(Role.ADMIN, Role.FINANCE, Role.SALES)
  quote(@Body(new ZodValidationPipe(quoteSchema)) dto: QuoteDto) {
    return this.pricing.quote(dto.customerId, dto.items);
  }
}
