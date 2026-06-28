import { z } from 'zod';
import { CheckStatus, Role } from '../enums';

/** %0–%100 arası oran, 0–1 kesir olarak (örn. 0.20). */
const rateSchema = z.number().min(0).max(1);

// ---------- Auth ----------
export const loginSchema = z.object({
  username: z.string().min(1),
  password: z.string().min(1),
});
export type LoginDto = z.infer<typeof loginSchema>;

// ---------- Users ----------
export const createUserSchema = z.object({
  name: z.string().min(1),
  username: z.string().min(3),
  password: z.string().min(4),
  role: z.nativeEnum(Role),
});
export type CreateUserDto = z.infer<typeof createUserSchema>;

// ---------- Customers ----------
export const createCustomerSchema = z.object({
  code: z.string().min(1),
  companyName: z.string().min(1),
  taxOffice: z.string().optional(),
  taxNumber: z.string().optional(),
  phone: z.string().optional(),
  address: z.string().optional(),
  riskLimit: z.number().nonnegative().default(0),
});
export type CreateCustomerDto = z.infer<typeof createCustomerSchema>;

export const updateCustomerSchema = createCustomerSchema.partial();
export type UpdateCustomerDto = z.infer<typeof updateCustomerSchema>;

// ---------- Pricing Rules ----------
export const pricingRuleSchema = z.object({
  vatRateOverride: rateSchema.nullable().optional(),
  discountRateOverride: rateSchema.nullable().optional(),
  isActive: z.boolean().default(true),
});
export type PricingRuleDto = z.infer<typeof pricingRuleSchema>;

// ---------- Products ----------
export const createProductSchema = z.object({
  sku: z.string().min(1),
  name: z.string().min(1),
  unitPrice: z.number().nonnegative(),
  defaultVatRate: rateSchema,
  stockQuantity: z.number().int().nonnegative().default(0),
});
export type CreateProductDto = z.infer<typeof createProductSchema>;

export const updateProductSchema = createProductSchema.partial();
export type UpdateProductDto = z.infer<typeof updateProductSchema>;

// ---------- Pricing quote (sepet önizleme) ----------
export const quoteSchema = z.object({
  customerId: z.string().uuid(),
  items: z
    .array(
      z.object({
        productId: z.string().uuid(),
        quantity: z.number().int().positive(),
      }),
    )
    .min(1),
});
export type QuoteDto = z.infer<typeof quoteSchema>;

// ---------- Sales order (sevkiyat) ----------
export const createSalesOrderSchema = z.object({
  customerId: z.string().uuid(),
  documentDate: z.string().optional(), // ISO tarih; boşsa bugün
  items: z
    .array(
      z.object({
        productId: z.string().uuid(),
        quantity: z.number().int().positive(),
      }),
    )
    .min(1),
});
export type CreateSalesOrderDto = z.infer<typeof createSalesOrderSchema>;

// ---------- Tahsilat ----------
export const cashCollectionSchema = z.object({
  customerId: z.string().uuid(),
  amount: z.number().positive(),
  date: z.string().optional(),
  note: z.string().optional(),
});
export type CashCollectionDto = z.infer<typeof cashCollectionSchema>;

export const checkReceiveSchema = z.object({
  customerId: z.string().uuid(),
  bankName: z.string().min(1),
  checkNumber: z.string().min(1),
  dueDate: z.string(),
  amount: z.number().positive(),
  drawerInfo: z.string().optional(),
});
export type CheckReceiveDto = z.infer<typeof checkReceiveSchema>;

export const checkStatusUpdateSchema = z.object({
  status: z.nativeEnum(CheckStatus),
});
export type CheckStatusUpdateDto = z.infer<typeof checkStatusUpdateSchema>;
