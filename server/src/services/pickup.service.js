import {
  PICKUP_STATUS,
  RESERVATION_STATUS,
} from '../config/constants.js';
import { pickupRepository } from '../repositories/pickup.repository.js';
import { ApiError } from '../utils/ApiError.js';
import {
  calculateDonationQuantities,
  computeDonationStatus,
  roundQty,
} from '../utils/donationStatus.js';
import { generatePickupCode, verifyPickupCode } from '../utils/pickupCode.js';

/**
 * Strips sensitive code hash before returning a pickup over the API.
 */
function sanitizePickup(pickup) {
  if (!pickup) return null;
  const { confirmationCodeHash: _hash, confirmationCode: _opaque, ...safe } = pickup;
  if (safe.reservation) {
    safe.reservation = {
      ...safe.reservation,
      reservedQuantity: roundQty(safe.reservation.reservedQuantity),
      donation: safe.reservation.donation
        ? {
            ...safe.reservation.donation,
            quantity: roundQty(safe.reservation.donation.quantity),
            pickupAddress: safe.reservation.donation.pickupAddress
              ? {
                  ...safe.reservation.donation.pickupAddress,
                  latitude: Number(safe.reservation.donation.pickupAddress.latitude),
                  longitude: Number(safe.reservation.donation.pickupAddress.longitude),
                }
              : null,
          }
        : undefined,
    };
  }
  return safe;
}

export function createPickupService(repo = pickupRepository) {
  return {
    /**
     * Schedules a pickup for a CONFIRMED reservation and generates a secure
     * random confirmation code stored as a SHA-256 hash.
     * The plaintext code is returned ONCE and sent only to the receiver via notification.
     */
    async schedulePickup(actor, { reservationId, scheduledAt, notes }) {
      const scheduledDate = new Date(scheduledAt);
      if (Number.isNaN(scheduledDate.getTime())) {
        throw ApiError.badRequest('Invalid scheduled pickup date/time');
      }

      return repo.runInTransaction(async (tx) => {
        const reservation = await repo.findReservationWithPickup(tx, reservationId);
        if (!reservation) {
          throw ApiError.notFound('Reservation not found');
        }

        const isReceiverOwner = reservation.receiverId === actor.id;
        const isDonorOwner = reservation.donation.donorId === actor.id;
        const isAdmin = actor.role === 'ADMIN';

        if (!isReceiverOwner && !isDonorOwner && !isAdmin) {
          throw ApiError.forbidden('You do not have permission to schedule this pickup');
        }

        if (reservation.status !== RESERVATION_STATUS.CONFIRMED) {
          throw ApiError.badRequest(
            'Pickups can only be scheduled for CONFIRMED reservations'
          );
        }

        if (reservation.pickup) {
          throw ApiError.conflict('A pickup has already been scheduled for this reservation');
        }

        if (scheduledDate.getTime() > new Date(reservation.donation.expiryAt).getTime()) {
          throw ApiError.badRequest('Scheduled pickup cannot be after the donation expiry time');
        }

        const { plainCode, hash, hint } = generatePickupCode();

        const created = await repo.createPickupInTx(tx, {
          reservationId: reservation.id,
          scheduledAt: scheduledDate,
          pickupStatus: PICKUP_STATUS.SCHEDULED,
          // Never store plaintext confirmation code in the database
          confirmationCode: hash.slice(0, 32),
          confirmationCodeHash: hash,
          confirmationCodeHint: hint,
          notes: notes || null,
        });

        await repo.createNotificationInTx(tx, {
          userId: reservation.receiverId,
          title: 'Pickup Scheduled — Verification Code',
          message: `Your pickup for "${reservation.donation.title}" is scheduled for ${scheduledDate.toLocaleString()}. Share code ${plainCode} with the donor upon arrival.`,
        });

        await repo.createNotificationInTx(tx, {
          userId: reservation.donation.donorId,
          title: 'Pickup Scheduled',
          message: `${reservation.receiver.organizationName} scheduled a pickup for "${reservation.donation.title}" at ${scheduledDate.toLocaleString()} (Code hint: ${hint}).`,
        });

        return {
          pickup: sanitizePickup(created),
          // Only expose plaintext code to receiver/admin during scheduling response
          confirmationCode: isReceiverOwner || isAdmin ? plainCode : undefined,
        };
      });
    },

    async listMyPickups(user, query) {
      const result = await repo.findManyForUserPaginated(user, query);
      return {
        items: result.items.map(sanitizePickup),
        meta: {
          total: result.total,
          page: result.page,
          limit: result.limit,
          totalPages: result.totalPages,
        },
      };
    },

    async getPickupById(id, actor) {
      const pickup = await repo.findById(id);
      if (!pickup) throw ApiError.notFound('Pickup not found');

      const isReceiverOwner = pickup.reservation.receiverId === actor.id;
      const isDonorOwner = pickup.reservation.donation.donorId === actor.id;
      const isAdmin = actor.role === 'ADMIN';

      if (!isReceiverOwner && !isDonorOwner && !isAdmin) {
        throw ApiError.forbidden('You do not have permission to view this pickup');
      }

      return sanitizePickup(pickup);
    },

    /**
     * Donor verifies the receiver's confirmation code using constant-time SHA-256 comparison.
     * Atomically completes the pickup, reservation, and recalculates donation status.
     */
    async verifyAndCompletePickup(pickupId, actor, { confirmationCode, notes }) {
      const initial = await repo.findById(pickupId);
      if (!initial) throw ApiError.notFound('Pickup not found');

      if (initial.reservation.donation.donorId !== actor.id && actor.role !== 'ADMIN') {
        throw ApiError.forbidden('Only the donor organization can verify pickup codes');
      }

      return repo.runInTransaction(async (tx) => {
        const current = await repo.findByIdInTx(tx, pickupId);
        if (!current) throw ApiError.notFound('Pickup not found');

        if (
          current.pickupStatus !== PICKUP_STATUS.SCHEDULED &&
          current.pickupStatus !== PICKUP_STATUS.IN_PROGRESS
        ) {
          throw ApiError.badRequest(
            `Pickup in status ${current.pickupStatus} cannot be verified`
          );
        }

        const storedHash = current.confirmationCodeHash;
        if (!verifyPickupCode(confirmationCode, storedHash)) {
          throw ApiError.badRequest('Invalid pickup confirmation code');
        }

        const lockedDonation = await repo.lockDonationRow(
          tx,
          current.reservation.donationId
        );
        const now = new Date();
        const completedAt =
          now.getTime() < new Date(current.scheduledAt).getTime()
            ? new Date(current.scheduledAt)
            : now;

        const updatedPickup = await repo.updatePickupInTx(tx, current.id, {
          pickupStatus: PICKUP_STATUS.COMPLETED,
          completedAt,
          notes: notes ?? current.notes,
        });

        await repo.updateReservationStatusInTx(
          tx,
          current.reservationId,
          RESERVATION_STATUS.COMPLETED
        );

        const allReservations = await repo.listDonationReservationsInTx(
          tx,
          lockedDonation.id
        );
        const qtys = calculateDonationQuantities(lockedDonation.quantity, allReservations);
        const nextDonationStatus = computeDonationStatus({
          currentStatus: lockedDonation.status,
          totalQuantity: lockedDonation.quantity,
          expiryAt: lockedDonation.expiryAt,
          activeReservedQuantity: qtys.reservedQuantity,
          completedQuantity: qtys.completedQuantity,
          now,
        });

        await repo.updateDonationStatusInTx(tx, lockedDonation.id, nextDonationStatus);

        await repo.createNotificationInTx(tx, {
          userId: current.reservation.receiverId,
          title: 'Pickup Verified & Completed',
          message: `Collection of "${current.reservation.donation.title}" has been verified and completed. Thank you for rescuing surplus food!`,
        });

        await repo.createNotificationInTx(tx, {
          userId: current.reservation.donation.donorId,
          title: 'Donation Handover Completed',
          message: `${current.reservation.receiver.organizationName} collected "${current.reservation.donation.title}".`,
        });

        return {
          pickup: sanitizePickup(updatedPickup),
          donationStatus: nextDonationStatus,
        };
      });
    },

    /**
     * Updates pickup status inside a transaction, keeping the linked reservation
     * and donation stock consistent (CANCELLED / FAILED release stock back).
     */
    async updatePickupStatus(pickupId, actor, { status, notes }) {
      const initial = await repo.findById(pickupId);
      if (!initial) throw ApiError.notFound('Pickup not found');

      const isReceiverOwner = initial.reservation.receiverId === actor.id;
      const isDonorOwner = initial.reservation.donation.donorId === actor.id;
      const isAdmin = actor.role === 'ADMIN';

      if (!isReceiverOwner && !isDonorOwner && !isAdmin) {
        throw ApiError.forbidden('You do not have permission to update this pickup');
      }

      if (status === PICKUP_STATUS.COMPLETED && !isDonorOwner && !isAdmin) {
        throw ApiError.forbidden('Only the donor organization can mark a pickup as completed');
      }

      return repo.runInTransaction(async (tx) => {
        const current = await repo.findByIdInTx(tx, pickupId);
        if (!current) throw ApiError.notFound('Pickup not found');

        const allowedTransitions = {
          [PICKUP_STATUS.SCHEDULED]: [
            PICKUP_STATUS.IN_PROGRESS,
            PICKUP_STATUS.COMPLETED,
            PICKUP_STATUS.FAILED,
            PICKUP_STATUS.CANCELLED,
          ],
          [PICKUP_STATUS.IN_PROGRESS]: [
            PICKUP_STATUS.COMPLETED,
            PICKUP_STATUS.FAILED,
            PICKUP_STATUS.CANCELLED,
          ],
        };

        const allowed = allowedTransitions[current.pickupStatus] || [];
        if (!allowed.includes(status)) {
          throw ApiError.badRequest(
            `Cannot transition pickup from ${current.pickupStatus} to ${status}`
          );
        }

        const lockedDonation = await repo.lockDonationRow(
          tx,
          current.reservation.donationId
        );
        const now = new Date();
        const pickupUpdate = {
          pickupStatus: status,
          notes: notes ?? current.notes,
        };

        if (status === PICKUP_STATUS.COMPLETED) {
          pickupUpdate.completedAt =
            now.getTime() < new Date(current.scheduledAt).getTime()
              ? new Date(current.scheduledAt)
              : now;
        }

        const updatedPickup = await repo.updatePickupInTx(tx, current.id, pickupUpdate);

        // Keep reservation status synchronized transactionally
        let nextDonationStatus = lockedDonation.status;
        if (status === PICKUP_STATUS.COMPLETED) {
          await repo.updateReservationStatusInTx(
            tx,
            current.reservationId,
            RESERVATION_STATUS.COMPLETED
          );
        } else if (status === PICKUP_STATUS.CANCELLED || status === PICKUP_STATUS.FAILED) {
          await repo.updateReservationStatusInTx(
            tx,
            current.reservationId,
            RESERVATION_STATUS.CANCELLED
          );
        }

        if (
          status === PICKUP_STATUS.COMPLETED ||
          status === PICKUP_STATUS.CANCELLED ||
          status === PICKUP_STATUS.FAILED
        ) {
          const allReservations = await repo.listDonationReservationsInTx(
            tx,
            lockedDonation.id
          );
          const qtys = calculateDonationQuantities(lockedDonation.quantity, allReservations);
          nextDonationStatus = computeDonationStatus({
            currentStatus: lockedDonation.status,
            totalQuantity: lockedDonation.quantity,
            expiryAt: lockedDonation.expiryAt,
            activeReservedQuantity: qtys.reservedQuantity,
            completedQuantity: qtys.completedQuantity,
            now,
          });
          await repo.updateDonationStatusInTx(tx, lockedDonation.id, nextDonationStatus);
        }

        const notifyUserId = isDonorOwner
          ? current.reservation.receiverId
          : current.reservation.donation.donorId;
        await repo.createNotificationInTx(tx, {
          userId: notifyUserId,
          title: `Pickup ${status.replace('_', ' ')}`,
          message: `Pickup for "${current.reservation.donation.title}" is now ${status.replace('_', ' ')}.`,
        });

        return {
          pickup: sanitizePickup(updatedPickup),
          donationStatus: nextDonationStatus,
        };
      });
    },
  };
}

export const pickupService = createPickupService();
