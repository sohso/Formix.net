import { z } from 'zod';
import { INFILLS, LAYER_HEIGHTS, MAX_QTY } from '@/lib/constants';
import { GOVERNORATES } from '@/lib/governorates';

// Error messages are translation keys (see dict.errors); the UI translates them.
export function normalizePhone(raw: string): string {
  let d = raw.replace(/[\s\-().]/g, '');
  d = d.replace(/^\+?20/, '0').replace(/^0020/, '0');
  return d;
}
const egPhone = z.string().trim().min(1, 'required').refine((v) => /^01[0125]\d{8}$/.test(normalizePhone(v)), 'phone');
const optionalPhone = z
  .string()
  .trim()
  .optional()
  .transform((v) => v ?? '')
  .refine((v) => v === '' || /^01[0125]\d{8}$/.test(normalizePhone(v)), 'phone');

export const configSchema = z.object({
  materialId: z.string().uuid(),
  colorId: z.string().uuid(),
  layerHeight: z.number().refine((v) => (LAYER_HEIGHTS as readonly number[]).includes(v), 'invalid'),
  infill: z.number().refine((v) => (INFILLS as readonly number[]).includes(v), 'invalid'),
  quantity: z.number().int().min(1, 'invalid').max(MAX_QTY, 'invalid'),
  supports: z.boolean(),
  highQuality: z.boolean(),
  deliveryMethod: z.enum(['pickup', 'delivery']),
});

export const quoteSchema = configSchema.extend({ uploadId: z.string().uuid() });

export const customerSchema = z
  .object({
    fullName: z.string().trim().min(3, 'tooShort').max(100),
    phone: egPhone,
    whatsapp: optionalPhone,
    email: z
      .string()
      .trim()
      .max(160)
      .optional()
      .transform((v) => v ?? '')
      .refine((v) => v === '' || z.string().email().safeParse(v).success, 'email'),
    governorate: z.string().trim().max(60).optional().transform((v) => v ?? ''),
    city: z.string().trim().max(100).optional().transform((v) => v ?? ''),
    address: z.string().trim().max(300).optional().transform((v) => v ?? ''),
    notes: z.string().trim().max(1000).optional().transform((v) => v ?? ''),
    deliveryMethod: z.enum(['pickup', 'delivery']),
  })
  .superRefine((v, ctx) => {
    if (v.deliveryMethod === 'delivery') {
      if (!(GOVERNORATES as readonly { en: string }[]).some((g) => g.en === v.governorate))
        ctx.addIssue({ code: 'custom', path: ['governorate'], message: 'required' });
      if (v.city.length < 2) ctx.addIssue({ code: 'custom', path: ['city'], message: 'required' });
      if (v.address.length < 8) ctx.addIssue({ code: 'custom', path: ['address'], message: 'tooShort' });
    }
  });

export const orderSchema = quoteSchema.and(customerSchema);

export const contactSchema = z.object({
  name: z.string().trim().min(2, 'tooShort').max(100),
  phone: optionalPhone,
  email: z.string().trim().max(160).optional().transform((v) => v ?? '').refine((v) => v === '' || z.string().email().safeParse(v).success, 'email'),
  message: z.string().trim().min(5, 'tooShort').max(2000),
  website: z.string().optional(), // honeypot
});
