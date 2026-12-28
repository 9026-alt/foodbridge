import { z } from 'zod';

export const listUsersQuerySchema = z.object({
  role: z.enum(['DONOR', 'RECEIVER', 'ADMIN']).optional(),
  verificationStatus: z.enum(['PENDING', 'VERIFIED', 'REJECTED', 'SUSPENDED']).optional(),
  search: z.string().trim().max(120).optional(),
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
});

export const updateVerificationSchema = z.object({
  status: z.enum(['PENDING', 'VERIFIED', 'REJECTED', 'SUSPENDED']),
  note: z.string().trim().max(500).optional(),
});

export const uuidParamSchema = z.object({
  id: z.string().uuid('Invalid identifier format'),
});
