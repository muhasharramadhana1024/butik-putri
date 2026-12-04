import { z } from 'zod';

export const checkoutSchema = z.object({
  addressId: z.string().optional(),
  shippingAddress: z
    .object({
      recipientName: z.string().trim().min(2).max(100),
      phone: z.string().trim().min(8).max(20),
      province: z.string().trim().min(2).max(80),
      city: z.string().trim().min(2).max(80),
      district: z.string().trim().min(2).max(80),
      village: z.string().trim().min(2).max(80),
      postalCode: z.string().trim().min(4).max(10),
      streetAddress: z.string().trim().min(5).max(500),
      deliveryInstructions: z.string().trim().max(300).optional(),
    })
    .optional(),
  voucherCode: z.string().trim().max(40).optional(),
  shippingNotes: z.string().trim().max(300).optional(),
}).refine(
  (data) => Boolean(data.addressId) || Boolean(data.shippingAddress),
  { message: 'Either addressId or shippingAddress must be provided' }
);

export const updateOrderStatusSchema = z.object({
  status: z.enum([
    'PENDING_PAYMENT',
    'PROCESSING',
    'PACKED',
    'SHIPPED',
    'COMPLETED',
    'CANCELLED',
    'EXPIRED',
  ]),
});

export const createVoucherSchema = z.object({
  code: z.string().trim().min(3).max(40).toUpperCase(),
  description: z.string().trim().max(300).optional(),
  discountType: z.enum(['PERCENTAGE', 'FIXED']),
  discountValue: z.coerce.number().positive(),
  minPurchase: z.coerce.number().min(0).default(0),
  maxDiscount: z.coerce.number().positive().optional().nullable(),
  startDate: z.coerce.date(),
  endDate: z.coerce.date(),
  usageLimit: z.coerce.number().int().positive().optional().nullable(),
  perCustomerLimit: z.coerce.number().int().positive().optional().nullable(),
  isActive: z.boolean().default(true),
}).refine((d) => d.endDate > d.startDate, {
  message: 'End date must be after start date',
  path: ['endDate'],
}).refine(
  (d) => d.discountType !== 'PERCENTAGE' || d.discountValue <= 100,
  { message: 'Percentage discount cannot exceed 100%', path: ['discountValue'] }
);

export const updateVoucherSchema = z.object({
  description: z.string().trim().max(300).optional(),
  discountType: z.enum(['PERCENTAGE', 'FIXED']).optional(),
  discountValue: z.coerce.number().positive().optional(),
  minPurchase: z.coerce.number().min(0).optional(),
  maxDiscount: z.coerce.number().positive().optional().nullable(),
  startDate: z.coerce.date().optional(),
  endDate: z.coerce.date().optional(),
  usageLimit: z.coerce.number().int().positive().optional().nullable(),
  perCustomerLimit: z.coerce.number().int().positive().optional().nullable(),
  isActive: z.boolean().optional(),
});
