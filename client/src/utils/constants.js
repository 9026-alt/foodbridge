export const DONOR_ORG_TYPES = [
  { value: 'RESTAURANT', label: 'Restaurant' },
  { value: 'HOTEL', label: 'Hotel' },
  { value: 'BAKERY', label: 'Bakery' },
  { value: 'SUPERMARKET', label: 'Supermarket' },
  { value: 'COLLEGE_CANTEEN', label: 'College Canteen' },
];

export const RECEIVER_ORG_TYPES = [
  { value: 'NGO', label: 'NGO' },
  { value: 'FOOD_BANK', label: 'Food Bank' },
  { value: 'COMMUNITY_ORG', label: 'Community Organization' },
];

export const ORG_TYPE_LABELS = {
  RESTAURANT: 'Restaurant',
  HOTEL: 'Hotel',
  BAKERY: 'Bakery',
  SUPERMARKET: 'Supermarket',
  COLLEGE_CANTEEN: 'College Canteen',
  NGO: 'NGO',
  FOOD_BANK: 'Food Bank',
  COMMUNITY_ORG: 'Community Organization',
  PLATFORM: 'Platform',
};

export const ROLE_LABELS = {
  DONOR: 'Food Donor',
  RECEIVER: 'Receiver Organization',
  ADMIN: 'Administrator',
};

export const VERIFICATION_BADGE_MAP = {
  VERIFIED: { label: 'Verified', variant: 'success' },
  PENDING: { label: 'Pending Review', variant: 'warning' },
  REJECTED: { label: 'Rejected', variant: 'danger' },
  SUSPENDED: { label: 'Suspended', variant: 'neutral' },
};

export const FOOD_CATEGORIES = [
  { value: 'COOKED_MEALS', label: 'Cooked meals' },
  { value: 'BAKERY', label: 'Bakery products' },
  { value: 'FRUITS', label: 'Fruits' },
  { value: 'VEGETABLES', label: 'Vegetables' },
  { value: 'DAIRY', label: 'Dairy products' },
  { value: 'PACKAGED', label: 'Packaged food' },
  { value: 'OTHER', label: 'Other' },
];

export const FOOD_CATEGORY_LABELS = {
  COOKED_MEALS: 'Cooked meals',
  BAKERY: 'Bakery products',
  FRUITS: 'Fruits',
  VEGETABLES: 'Vegetables',
  PRODUCE: 'Produce',
  DAIRY: 'Dairy products',
  PACKAGED: 'Packaged food',
  BEVERAGES: 'Beverages',
  FROZEN: 'Frozen',
  OTHER: 'Other',
};

export const DONATION_UNITS = [
  { value: 'MEALS', label: 'Meals' },
  { value: 'KG', label: 'Kilograms (kg)' },
  { value: 'GRAMS', label: 'Grams (g)' },
  { value: 'PORTIONS', label: 'Portions' },
  { value: 'BOXES', label: 'Boxes' },
  { value: 'LITERS', label: 'Liters' },
  { value: 'ITEMS', label: 'Items' },
];

export const DONATION_UNIT_LABELS = {
  MEALS: 'meals',
  KG: 'kg',
  GRAMS: 'g',
  PORTIONS: 'portions',
  BOXES: 'boxes',
  LITERS: 'L',
  ITEMS: 'items',
};

export const DONATION_STATUS_BADGE_MAP = {
  AVAILABLE: { label: 'Available', variant: 'success' },
  PARTIALLY_RESERVED: { label: 'Partially Reserved', variant: 'warning' },
  FULLY_RESERVED: { label: 'Fully Reserved', variant: 'info' },
  RESERVED: { label: 'Fully Reserved', variant: 'info' },
  COMPLETED: { label: 'Completed', variant: 'brand' },
  EXPIRED: { label: 'Expired', variant: 'neutral' },
  CANCELLED: { label: 'Cancelled', variant: 'danger' },
};

export const RESERVATION_STATUS_BADGE_MAP = {
  PENDING: { label: 'Pending', variant: 'warning' },
  CONFIRMED: { label: 'Confirmed', variant: 'success' },
  REJECTED: { label: 'Rejected', variant: 'danger' },
  CANCELLED: { label: 'Cancelled', variant: 'neutral' },
  COMPLETED: { label: 'Completed', variant: 'brand' },
};

export const PICKUP_STATUS_BADGE_MAP = {
  SCHEDULED: { label: 'Scheduled', variant: 'info' },
  IN_PROGRESS: { label: 'In Progress', variant: 'warning' },
  COMPLETED: { label: 'Completed', variant: 'success' },
  FAILED: { label: 'Failed', variant: 'danger' },
  CANCELLED: { label: 'Cancelled', variant: 'neutral' },
};

export const NEARBY_RADIUS_OPTIONS = [
  { value: '', label: 'Any distance' },
  { value: '2', label: 'Within 2 km' },
  { value: '5', label: 'Within 5 km' },
  { value: '10', label: 'Within 10 km' },
  { value: '20', label: 'Within 20 km' },
];

export function getHomeRouteForRole(role) {
  if (role === 'DONOR') return '/donor';
  if (role === 'RECEIVER') return '/receiver';
  if (role === 'ADMIN') return '/admin';
  return '/dashboard';
}
