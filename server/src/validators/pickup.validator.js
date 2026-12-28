import { z } from 'zod';
import { FOOD_CATEGORIES } from '../config/constants.js';

export const schedulePickupSchema = z.object({
  reservationId: z.string().uuid('Invalid reservation ID'),
  scheduledAt: z.coerce.date({ invalid_type_error: 'Valid scheduled pickup time is required' }),
  notes: z.string().trim().max(500).optional(),
});

export const verifyPickupCodeSchema = z.object({
  confirmationCode: z
    .string()
    .trim()
    .min(6, 'Confirmation code is required')
    .max(24),
  notes: z.string().trim().max(500).optional(),
});

export const updatePickupStatusSchema = z.object({
  status: z.enum(['IN_PROGRESS', 'COMPLETED', 'FAILED', 'CANCELLED'], {
    errorMap: () => ({
      message: 'Status must be IN_PROGRESS, COMPLETED, FAILED, or CANCELLED',
    }),
  }),
  notes: z.string().trim().max(500).optional(),
});

export const listPickupsQuerySchema = z.object({
  status: z
    .enum(['SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'FAILED', 'CANCELLED'])
    .optional(),
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
});

export const nearbyDonationsQuerySchema = z.object({
  latitude: z.coerce.number().min(-90).max(90).optional(),
  longitude: z.coerce.number().min(-180).max(180).optional(),
  radiusKm: z.coerce
    .number()
    .refine((v) => [2, 5, 10, 20, 50].includes(v), {
      message: 'Radius must be one of 2, 5, 10, 20, or 50 km',
    })
    .optional(),
  foodCategory: z.enum(FOOD_CATEGORIES).optional(),
  preferredCategories: z
    .string()
    .optional()
    .transform((val) =>
      val
        ? val
            .split(',')
            .map((s) => s.trim())
            .filter((s) => FOOD_CATEGORIES.includes(s))
        : []
    ),
  operatingCapacity: z.coerce.number().positive().optional(),
  preferredQuantity: z.coerce.number().positive().optional(),
  search: z.string().trim().max(160).optional(),
  sort: z.enum(['proximity', 'match_score', 'expiring_soon', 'newest']).default('match_score'),
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
});
