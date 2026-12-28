import {
  ACTIVE_RESERVATION_STATUSES,
  DONATION_STATUS,
  RESERVATION_STATUS,
} from '../config/constants.js';

/**
 * Rounds numeric quantities to 2 decimal places to match PostgreSQL DECIMAL(10, 2).
 */
export function roundQty(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

/**
 * Calculates reserved (active stock-holding), completed, and remaining quantities.
 */
export function calculateDonationQuantities(totalQuantity, reservations = []) {
  const total = roundQty(totalQuantity);

  let activeReserved = 0;
  let confirmedReserved = 0;
  let completedQuantity = 0;

  for (const r of reservations) {
    const qty = Number(r.reservedQuantity);
    if (ACTIVE_RESERVATION_STATUSES.includes(r.status)) {
      activeReserved += qty;
    }
    if (r.status === RESERVATION_STATUS.CONFIRMED) {
      confirmedReserved += qty;
    }
    if (r.status === RESERVATION_STATUS.COMPLETED) {
      completedQuantity += qty;
    }
  }

  const allocated = roundQty(activeReserved + completedQuantity);
  const remainingQuantity = roundQty(Math.max(0, total - allocated));

  return {
    totalQuantity: total,
    reservedQuantity: roundQty(activeReserved),
    confirmedQuantity: roundQty(confirmedReserved),
    completedQuantity: roundQty(completedQuantity),
    allocatedQuantity: allocated,
    remainingQuantity,
  };
}

/**
 * Deterministically computes the authoritative DonationStatus from:
 * - Current explicit terminal status (CANCELLED / COMPLETED)
 * - Expiry timestamp vs now
 * - Total quantity vs active (PENDING/CONFIRMED) and completed reservations
 */
export function computeDonationStatus({
  currentStatus,
  totalQuantity,
  expiryAt,
  activeReservedQuantity,
  completedQuantity = 0,
  now = new Date(),
}) {
  if (currentStatus === DONATION_STATUS.CANCELLED) {
    return DONATION_STATUS.CANCELLED;
  }

  const total = roundQty(totalQuantity);
  const active = roundQty(activeReservedQuantity);
  const completed = roundQty(completedQuantity);
  const allocated = roundQty(active + completed);

  // Fully fulfilled with zero active reservations pending
  if (total > 0 && completed >= total && active === 0) {
    return DONATION_STATUS.COMPLETED;
  }

  if (currentStatus === DONATION_STATUS.COMPLETED && active === 0) {
    return DONATION_STATUS.COMPLETED;
  }

  if (expiryAt && new Date(expiryAt).getTime() <= now.getTime()) {
    return DONATION_STATUS.EXPIRED;
  }

  if (allocated >= total) {
    return DONATION_STATUS.FULLY_RESERVED;
  }

  if (allocated > 0) {
    return DONATION_STATUS.PARTIALLY_RESERVED;
  }

  return DONATION_STATUS.AVAILABLE;
}

/**
 * Formats a donation record with computed stock quantities for API responses.
 */
export function serializeDonation(donation) {
  if (!donation) return null;
  const reservations = Array.isArray(donation.reservations) ? donation.reservations : [];
  const qty = calculateDonationQuantities(donation.quantity, reservations);

  const pickupAddress = donation.pickupAddress
    ? {
        ...donation.pickupAddress,
        latitude: Number(donation.pickupAddress.latitude),
        longitude: Number(donation.pickupAddress.longitude),
      }
    : null;

  const { reservations: _rawReservations, ...rest } = donation;

  return {
    ...rest,
    quantity: roundQty(donation.quantity),
    pickupAddress,
    reservedQuantity: qty.reservedQuantity,
    confirmedQuantity: qty.confirmedQuantity,
    completedQuantity: qty.completedQuantity,
    remainingQuantity: qty.remainingQuantity,
    activeReservationsCount: reservations.filter((r) =>
      ACTIVE_RESERVATION_STATUSES.includes(r.status)
    ).length,
  };
}
