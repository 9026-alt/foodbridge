import { z } from 'zod';

export const REPORT_REASONS = [
  'FOOD_SAFETY',
  'INACCURATE_LISTING',
  'FAKE_ORGANIZATION',
  'MISSED_PICKUP',
  'NO_SHOW',
  'MISCONDUCT',
  'SPAM',
  'OTHER',
];

export const createReportSchema = z.object({
  donationId: z.string().uuid('Invalid donation ID'),
  reason: z.enum(REPORT_REASONS, {
    errorMap: () => ({ message: 'Please select a valid report reason' }),
  }),
  description: z
    .string()
    .trim()
    .min(10, 'Please provide at least 10 characters describing the issue')
    .max(2000),
});

export const resolveReportSchema = z.object({
  status: z.enum(['UNDER_REVIEW', 'RESOLVED', 'DISMISSED']),
  resolutionNote: z.string().trim().max(1000).optional(),
});

export const listReportsQuerySchema = z.object({
  status: z.enum(['OPEN', 'UNDER_REVIEW', 'RESOLVED', 'DISMISSED']).optional(),
  reason: z.enum(REPORT_REASONS).optional(),
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
});
