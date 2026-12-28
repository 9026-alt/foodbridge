import { z } from 'zod';
import {
  DONOR_ORG_TYPES,
  RECEIVER_ORG_TYPES,
  SELF_REGISTER_ROLES,
} from '../config/constants.js';

const ALL_REGISTRABLE_ORG_TYPES = [...DONOR_ORG_TYPES, ...RECEIVER_ORG_TYPES];

export const registerSchema = z
  .object({
    name: z.string().trim().min(2, 'Name must be at least 2 characters').max(120),
    email: z.string().trim().toLowerCase().email('Please provide a valid email address').max(255),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .max(128)
      .regex(/[A-Z]/, 'Password must include at least one uppercase letter')
      .regex(/[a-z]/, 'Password must include at least one lowercase letter')
      .regex(/[0-9]/, 'Password must include at least one number'),
    phone: z
      .string()
      .trim()
      .min(7, 'Phone number must be at least 7 characters')
      .max(30),
    role: z.enum(SELF_REGISTER_ROLES, {
      errorMap: () => ({ message: 'Role must be either DONOR or RECEIVER' }),
    }),
    organizationName: z
      .string()
      .trim()
      .min(2, 'Organization name must be at least 2 characters')
      .max(160),
    organizationType: z.enum(ALL_REGISTRABLE_ORG_TYPES, {
      errorMap: () => ({ message: 'Please select a valid organization type' }),
    }),
    address: z.string().trim().min(5, 'Street address is required').max(300),
    city: z.string().trim().min(2, 'City is required').max(100),
    latitude: z.coerce
      .number()
      .min(-90, 'Latitude must be between -90 and 90')
      .max(90, 'Latitude must be between -90 and 90'),
    longitude: z.coerce
      .number()
      .min(-180, 'Longitude must be between -180 and 180')
      .max(180, 'Longitude must be between -180 and 180'),
  })
  .superRefine((data, ctx) => {
    if (data.role === 'DONOR' && !DONOR_ORG_TYPES.includes(data.organizationType)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['organizationType'],
        message: `Donor organization type must be one of: ${DONOR_ORG_TYPES.join(', ')}`,
      });
    }
    if (data.role === 'RECEIVER' && !RECEIVER_ORG_TYPES.includes(data.organizationType)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['organizationType'],
        message: `Receiver organization type must be one of: ${RECEIVER_ORG_TYPES.join(', ')}`,
      });
    }
  });

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Please provide a valid email address'),
  password: z.string().min(1, 'Password is required'),
});
