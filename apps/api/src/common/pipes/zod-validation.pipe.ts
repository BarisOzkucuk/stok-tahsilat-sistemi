import { BadRequestException, Injectable, PipeTransform } from '@nestjs/common';
import { ZodSchema } from 'zod';

/** Gövdeyi paylaşılan Zod şemasına göre doğrular. Kullanım: @Body(new ZodValidationPipe(schema)) */
@Injectable()
export class ZodValidationPipe implements PipeTransform {
  constructor(private readonly schema: ZodSchema) {}

  transform(value: unknown) {
    const result = this.schema.safeParse(value);
    if (!result.success) {
      throw new BadRequestException({
        message: 'Doğrulama hatası',
        errors: result.error.flatten(),
      });
    }
    return result.data;
  }
}
