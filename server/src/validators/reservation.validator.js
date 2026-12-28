import { z } from 'zod';

export const createReservationSchema = z.object({
  donationId: z.string().uuid('Invalid donation ID'),
  reservedQuantity: z.coerce
    .number()
    .positive('Reserved quantity must be greater than zero')
    .max(100000, 'Reserved quantity exceeds maximum limit'),
});

export const updateReservationStatusSchema = z.object({
  status: z.enum(['CONFIRMED', 'REJECTED', 'COMPLETED'], {
    errorMap: () => ({
      message: 'Status must be CONFIRMED, REJECTED, or COMPLETED',
    }),
  }),
  note: z.string().trim().max(500).optional(),
});

export const cancelReservationSchema = z.object({
  reason: z.string().trim().max(500).optional(),
});

export const listReservationsQuerySchema = z.object({
  status: z
    .enum(['PENDING', 'CONFIRMED', 'REJECTED', 'CANCELLED', 'COMPLETED'])
    .optional(),
  donationId: z.string().uuid().optional(),
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
});
