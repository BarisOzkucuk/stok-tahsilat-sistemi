import { Prisma } from '@prisma/client';

/** Para/oran değerlerini Decimal'e çevirir. ASLA Float kullanma. */
export const D = (v: Prisma.Decimal.Value): Prisma.Decimal => new Prisma.Decimal(v);

export const ZERO = new Prisma.Decimal(0);
