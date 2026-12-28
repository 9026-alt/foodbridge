import { z } from 'zod';
import {
  DONATION_STATUS,
  DONATION_UNITS,
  FOOD_CATEGORIES,
} from '../config/constants.js';

const booleanFromForm = z.preprocess((val) => {
  if (typeof val === 'string') {
    if (val.toLowerCase() === 'true' || val === '1') return true;
    if (val.toLowerCase() === 'false' || val === '0') return false;
  }
  return val;
}, z.boolean());

const baseDonationFields = {
  title: z.string().trim().min(3, 'Title must be at least 3 characters').max(160),
  description: z.string().trim().min(10, 'Description must be at least 10 characters').max(2000),
  foodCategory: z.enum(FOOD_CATEGORIES, {
    errorMap: () => ({ message: 'Please select a valid food category' }),
  }),
  quantity: z.coerce
    .number()
    .positive('Quantity must be greater than zero')
    .max(100000, 'Quantity exceeds maximum limit'),
  unit: z.enum(DONATION_UNITS, {
    errorMap: () => ({ message: 'Please select a valid unit' }),
  }),
  preparedAt: z.coerce.date({ invalid_type_error: 'Valid preparation time is required' }),
  expiryAt: z.coerce.date({ invalid_type_error: 'Valid expiry time is required' }),
  pickupDeadline: z.coerce.date({ invalid_type_error: 'Valid pickup deadline is required' }),
  pickupAddressId: z.string().uuid('Invalid pickup address ID').optional(),
  // Optional inline pickup address creation when donor specifies a custom location
  pickupAddress: z.string().trim().min(5).max(300).optional(),
  pickupCity: z.string().trim().min(2).max(100).optional(),
  pickupLatitude: z.coerce.number().min(-90).max(90).optional(),
  pickupLongitude: z.coerce.number().min(-180).max(180).optional(),
  isPublished: booleanFromForm.default(true),
  imageUrl: z.string().trim().max(500).optional(),
};

export const createDonationSchema = z
  .object(baseDonationFields)
  .superRefine((data, ctx) => {
    if (data.expiryAt <= data.preparedAt) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['expiryAt'],
        message: 'Expiry time must be after preparation time',
      });
    }
    if (data.pickupDeadline < data.preparedAt) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['pickupDeadline'],
        message: 'Pickup deadline cannot be before preparation time',
      });
    }
    if (data.pickupDeadline > data.expiryAt) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['pickupDeadline'],
        message: 'Pickup deadline cannot be after expiry time',
      });
    }
    if (data.expiryAt <= new Date()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['expiryAt'],
        message: 'Expiry time must be in the future',
      });
    }
  });

export const updateDonationSchema = z
  .object({
    title: baseDonationFields.title.optional(),
    description: baseDonationFields.description.optional(),
    foodCategory: baseDonationFields.foodCategory.optional(),
    quantity: baseDonationFields.quantity.optional(),
    unit: baseDonationFields.unit.optional(),
    preparedAt: baseDonationFields.preparedAt.optional(),
    expiryAt: baseDonationFields.expiryAt.optional(),
    pickupDeadline: baseDonationFields.pickupDeadline.optional(),
    pickupAddressId: z.string().uuid('Invalid pickup address ID').optional(),
    isPublished: booleanFromForm.optional(),
    imageUrl: z.string().trim().max(500).nullable().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.preparedAt && data.expiryAt && data.expiryAt <= data.preparedAt) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['expiryAt'],
        message: 'Expiry time must be after preparation time',
      });
    }
    if (data.pickupDeadline && data.expiryAt && data.pickupDeadline > data.expiryAt) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['pickupDeadline'],
        message: 'Pickup deadline cannot be after expiry time',
      });
    }
    if (data.pickupDeadline && data.preparedAt && data.pickupDeadline < data.preparedAt) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['pickupDeadline'],
        message: 'Pickup deadline cannot be before preparation time',
      });
    }
  });

export const listDonationsQuerySchema = z.object({
  search: z.string().trim().max(160).optional(),
  foodCategory: z.enum(FOOD_CATEGORIES).optional(),
  city: z.string().trim().max(100).optional(),
  minQuantity: z.coerce.number().positive().optional(),
  maxQuantity: z.coerce.number().positive().optional(),
  expiringBefore: z.coerce.date().optional(),
  expiringAfter: z.coerce.date().optional(),
  status: z.enum(Object.values(DONATION_STATUS)).optional(),
  mine: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => v === 'true'),
  includeUnpublished: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => v === 'true'),
  sort: z.enum(['newest', 'expiring_soon', 'quantity_desc']).default('newest'),
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(12),
});
