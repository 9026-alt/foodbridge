export const USER_ROLES = Object.freeze({
  DONOR: 'DONOR',
  RECEIVER: 'RECEIVER',
  ADMIN: 'ADMIN',
});

export const SELF_REGISTER_ROLES = Object.freeze(['DONOR', 'RECEIVER']);

export const DONOR_ORG_TYPES = Object.freeze([
  'RESTAURANT',
  'HOTEL',
  'BAKERY',
  'SUPERMARKET',
  'COLLEGE_CANTEEN',
]);

export const RECEIVER_ORG_TYPES = Object.freeze([
  'NGO',
  'FOOD_BANK',
  'COMMUNITY_ORG',
]);

export const VERIFICATION_STATUS = Object.freeze({
  PENDING: 'PENDING',
  VERIFIED: 'VERIFIED',
  REJECTED: 'REJECTED',
  SUSPENDED: 'SUSPENDED',
});

export const FOOD_CATEGORIES = Object.freeze([
  'COOKED_MEALS',
  'BAKERY',
  'FRUITS',
  'VEGETABLES',
  'PRODUCE',
  'DAIRY',
  'PACKAGED',
  'BEVERAGES',
  'FROZEN',
  'OTHER',
]);

export const DONATION_UNITS = Object.freeze([
  'KG',
  'GRAMS',
  'MEALS',
  'PORTIONS',
  'BOXES',
  'LITERS',
  'ITEMS',
]);

export const DONATION_STATUS = Object.freeze({
  AVAILABLE: 'AVAILABLE',
  PARTIALLY_RESERVED: 'PARTIALLY_RESERVED',
  FULLY_RESERVED: 'FULLY_RESERVED',
  EXPIRED: 'EXPIRED',
  CANCELLED: 'CANCELLED',
  COMPLETED: 'COMPLETED',
});

export const RESERVATION_STATUS = Object.freeze({
  PENDING: 'PENDING',
  CONFIRMED: 'CONFIRMED',
  REJECTED: 'REJECTED',
  CANCELLED: 'CANCELLED',
  COMPLETED: 'COMPLETED',
});

/**
 * Reservation statuses that actively hold stock against a donation's total quantity.
 * Holding stock for both PENDING and CONFIRMED prevents overbooking under concurrency;
 * REJECTED and CANCELLED immediately release their quantity back to available stock.
 */
export const ACTIVE_RESERVATION_STATUSES = Object.freeze([
  RESERVATION_STATUS.PENDING,
  RESERVATION_STATUS.CONFIRMED,
]);

export const PICKUP_STATUS = Object.freeze({
  SCHEDULED: 'SCHEDULED',
  IN_PROGRESS: 'IN_PROGRESS',
  COMPLETED: 'COMPLETED',
  FAILED: 'FAILED',
  CANCELLED: 'CANCELLED',
});

export const NEARBY_RADII_KM = Object.freeze([2, 5, 10, 20]);

export const DEFAULT_MATCHING_WEIGHTS = Object.freeze({
  distance: 0.3,
  urgency: 0.25,
  category: 0.2,
  quantity: 0.15,
  capacity: 0.1,
});

export const AUTH_COOKIE_NAME = 'foodbridge_token';
