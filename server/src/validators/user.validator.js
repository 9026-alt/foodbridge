import { z } from 'zod';
import { DONOR_ORG_TYPES, RECEIVER_ORG_TYPES } from '../config/constants.js';

const ALL_ORG_TYPES = [...DONOR_ORG_TYPES, ...RECEIVER_ORG_TYPES, 'PLATFORM'];

export const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  phone: z.string().trim().min(7).max(30).optional(),
  organizationName: z.string().trim().min(2).max(160).optional(),
  organizationType: z.enum(ALL_ORG_TYPES).optional(),
  address: z.string().trim().min(5).max(300).optional(),
  city: z.string().trim().min(2).max(100).optional(),
  latitude: z.coerce.number().min(-90).max(90).optional(),
  longitude: z.coerce.number().min(-180).max(180).optional(),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z
    .string()
    .min(8, 'New password must be at least 8 characters')
    .max(128)
    .regex(/[A-Z]/, 'Password must include at least one uppercase letter')
    .regex(/[a-z]/, 'Password must include at least one lowercase letter')
    .regex(/[0-9]/, 'Password must include at least one number'),
});
