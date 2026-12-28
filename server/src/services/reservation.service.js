import {
  DONATION_STATUS,
  RESERVATION_STATUS,
  VERIFICATION_STATUS,
} from '../config/constants.js';
import { reservationRepository } from '../repositories/reservation.repository.js';
import { ApiError } from '../utils/ApiError.js';
import {
  calculateDonationQuantities,
  computeDonationStatus,
  roundQty,
} from '../utils/donationStatus.js';

function serializeReservation(r) {
  if (!r) return null;
  return {
    ...r,
    reservedQuantity: roundQty(r.reservedQuantity),
    donation: r.donation
      ? {
          ...r.donation,
          quantity: roundQty(r.donation.quantity),
          pickupAddress: r.donation.pickupAddress
            ? {
                ...r.donation.pickupAddress,
                latitude: Number(r.donation.pickupAddress.latitude),
                longitude: Number(r.donation.pickupAddress.longitude),
              }
            : null,
        }
      : undefined,
  };
}

export function createReservationService(repo = reservationRepository) {
  return {
    /**
     * Atomically creates a reservation using PostgreSQL row-level locking
     * (`SELECT ... FOR UPDATE OF d`) to guarantee zero over-reservation under concurrency.
     */
    async createReservation(receiverUser, { donationId, reservedQuantity }) {
      if (receiverUser.role !== 'RECEIVER') {
        throw ApiError.forbidden('Only receiver organizations can reserve donations');
      }

      const requestedQty = roundQty(reservedQuantity);
      if (requestedQty <= 0) {
        throw ApiError.badRequest('Reserved quantity must be greater than zero');
      }

      return repo.runInTransaction(async (tx) => {
        // Step 1 & 5: Lock the donation row & load donor verification status
        const donation = await repo.lockDonationRow(tx, donationId);
        if (!donation) {
          throw ApiError.notFound('Donation not found');
        }

        if (!donation.isPublished) {
          throw ApiError.badRequest('This donation is not currently published');
        }

        if (donation.status === DONATION_STATUS.CANCELLED) {
          throw ApiError.badRequest('This donation has been cancelled');
        }

        if (donation.status === DONATION_STATUS.COMPLETED) {
          throw ApiError.badRequest('This donation has already been completed');
        }

        // Step 2: Verify the donation has not expired
        const now = new Date();
        if (
          donation.status === DONATION_STATUS.EXPIRED ||
          new Date(donation.expiryAt).getTime() <= now.getTime()
        ) {
          await repo.updateDonationStatusInTx(tx, donation.id, DONATION_STATUS.EXPIRED);
          throw ApiError.badRequest('This donation has expired and can no longer be reserved');
        }

        // Step 3: Verify the donor is verified
        if (donation.donorVerificationStatus !== VERIFICATION_STATUS.VERIFIED) {
          throw ApiError.forbidden('The donor organization for this listing is not verified');
        }

        // Step 4: Verify the receiver is verified (re-checked inside transaction)
        const receiver = await repo.getReceiverVerification(tx, receiverUser.id);
        if (!receiver || receiver.verificationStatus !== VERIFICATION_STATUS.VERIFIED) {
          throw ApiError.forbidden(
            'Your organization must be verified before making reservations',
            'ORG_NOT_VERIFIED'
          );
        }

        // Step 6: Calculate remaining quantity from active & completed reservations
        const existingReservations = await repo.listDonationReservationsInTx(tx, donation.id);
        const qtys = calculateDonationQuantities(donation.quantity, existingReservations);

        // Step 7: Verify requested quantity does not exceed remaining quantity
        if (requestedQty > qtys.remainingQuantity) {
          throw ApiError.conflict(
            `Only ${qtys.remainingQuantity} ${donation.unit.toLowerCase()} remaining. Cannot reserve ${requestedQty}.`
          );
        }

        // Step 8: Create reservation in PENDING state (holds stock against concurrent requests)
        const created = await repo.createReservationInTx(tx, {
          donationId: donation.id,
          receiverId: receiver.id,
          reservedQuantity: requestedQty,
          status: RESERVATION_STATUS.PENDING,
        });

        // Step 9: Recalculate & update donation status
        const nextStatus = computeDonationStatus({
          currentStatus: donation.status,
          totalQuantity: donation.quantity,
          expiryAt: donation.expiryAt,
          activeReservedQuantity: qtys.reservedQuantity + requestedQty,
          completedQuantity: qtys.completedQuantity,
          now,
        });

        await repo.updateDonationStatusInTx(tx, donation.id, nextStatus);

        // Notify donor of new reservation request
        await repo.createNotificationInTx(tx, {
          userId: donation.donorId,
          title: 'New Reservation Request',
          message: `${receiver.organizationName} requested ${requestedQty} ${donation.unit.toLowerCase()} of "${donation.title}".`,
        });

        return {
          reservation: serializeReservation(created),
          remainingQuantity: roundQty(qtys.remainingQuantity - requestedQty),
          donationStatus: nextStatus,
        };
      });
    },

    async getMyReservations(receiverId, query) {
      const result = await repo.findByReceiverPaginated(receiverId, query);
      return {
        items: result.items.map(serializeReservation),
        meta: {
          total: result.total,
          page: result.page,
          limit: result.limit,
          totalPages: result.totalPages,
        },
      };
    },

    async getIncomingReservations(donorId, query) {
      const result = await repo.findByDonorPaginated(donorId, query);
      return {
        items: result.items.map(serializeReservation),
        meta: {
          total: result.total,
          page: result.page,
          limit: result.limit,
          totalPages: result.totalPages,
        },
      };
    },

    /**
     * Donor updates reservation status: CONFIRMED, REJECTED, or COMPLETED.
     * Runs inside a transaction with row lock on the donation so rejecting immediately
     * restores stock and recalculates donation availability safely.
     */
    async updateReservationStatus(reservationId, actor, { status, note }) {
      const initial = await repo.findById(reservationId);
      if (!initial) {
        throw ApiError.notFound('Reservation not found');
      }
      if (initial.donation.donorId !== actor.id && actor.role !== 'ADMIN') {
        throw ApiError.forbidden('Only the owning donor can update reservation status');
      }

      return repo.runInTransaction(async (tx) => {
        const donation = await repo.lockDonationRow(tx, initial.donationId);
        if (!donation) {
          throw ApiError.notFound('Associated donation not found');
        }

        const current = await repo.findByIdInTx(tx, reservationId);
        if (!current) {
          throw ApiError.notFound('Reservation not found');
        }

        const allowedTransitions = {
          [RESERVATION_STATUS.PENDING]: [
            RESERVATION_STATUS.CONFIRMED,
            RESERVATION_STATUS.REJECTED,
          ],
          [RESERVATION_STATUS.CONFIRMED]: [
            RESERVATION_STATUS.COMPLETED,
            RESERVATION_STATUS.REJECTED,
          ],
        };

        const validNext = allowedTransitions[current.status] || [];
        if (!validNext.includes(status)) {
          throw ApiError.badRequest(
            `Cannot change reservation status from ${current.status} to ${status}`
          );
        }

        const updatedReservation = await repo.updateStatusInTx(tx, current.id, status);

        // Recalculate donation status with updated reservation statuses
        const allReservations = await repo.listDonationReservationsInTx(tx, donation.id);
        const qtys = calculateDonationQuantities(donation.quantity, allReservations);
        const nextDonationStatus = computeDonationStatus({
          currentStatus: donation.status,
          totalQuantity: donation.quantity,
          expiryAt: donation.expiryAt,
          activeReservedQuantity: qtys.reservedQuantity,
          completedQuantity: qtys.completedQuantity,
        });

        await repo.updateDonationStatusInTx(tx, donation.id, nextDonationStatus);

        // Notify receiver
        const titles = {
          CONFIRMED: 'Reservation Confirmed',
          REJECTED: 'Reservation Rejected',
          COMPLETED: 'Reservation Completed',
        };
        const messages = {
          CONFIRMED: `Your request for ${Number(current.reservedQuantity)} ${donation.unit.toLowerCase()} of "${donation.title}" has been confirmed by the donor.`,
          REJECTED: `Your request for ${Number(current.reservedQuantity)} ${donation.unit.toLowerCase()} of "${donation.title}" was rejected and stock has been released.`,
          COMPLETED: `Your pickup for ${Number(current.reservedQuantity)} ${donation.unit.toLowerCase()} of "${donation.title}" has been marked as completed.`,
        };

        await repo.createNotificationInTx(tx, {
          userId: current.receiverId,
          title: titles[status],
          message: note ? `${messages[status]} Note: ${note}` : messages[status],
        });

        return {
          reservation: serializeReservation(updatedReservation),
          remainingQuantity: qtys.remainingQuantity,
          donationStatus: nextDonationStatus,
        };
      });
    },

    /**
     * Cancels a PENDING or CONFIRMED reservation (by owning receiver or owning donor)
     * inside a row-locked transaction, restoring reserved quantity to the donation.
     */
    async cancelReservation(reservationId, actor, { reason } = {}) {
      const initial = await repo.findById(reservationId);
      if (!initial) {
        throw ApiError.notFound('Reservation not found');
      }

      const isReceiverOwner = initial.receiverId === actor.id;
      const isDonorOwner = initial.donation.donorId === actor.id;
      const isAdmin = actor.role === 'ADMIN';

      if (!isReceiverOwner && !isDonorOwner && !isAdmin) {
        throw ApiError.forbidden('You do not have permission to cancel this reservation');
      }

      return repo.runInTransaction(async (tx) => {
        const donation = await repo.lockDonationRow(tx, initial.donationId);
        if (!donation) {
          throw ApiError.notFound('Associated donation not found');
        }

        const current = await repo.findByIdInTx(tx, reservationId);
        if (!current) {
          throw ApiError.notFound('Reservation not found');
        }

        if (
          current.status !== RESERVATION_STATUS.PENDING &&
          current.status !== RESERVATION_STATUS.CONFIRMED
        ) {
          throw ApiError.badRequest(
            `Reservations with status ${current.status} cannot be cancelled`
          );
        }

        const updatedReservation = await repo.updateStatusInTx(
          tx,
          current.id,
          RESERVATION_STATUS.CANCELLED
        );

        const allReservations = await repo.listDonationReservationsInTx(tx, donation.id);
        const qtys = calculateDonationQuantities(donation.quantity, allReservations);
        const nextDonationStatus = computeDonationStatus({
          currentStatus: donation.status,
          totalQuantity: donation.quantity,
          expiryAt: donation.expiryAt,
          activeReservedQuantity: qtys.reservedQuantity,
          completedQuantity: qtys.completedQuantity,
        });

        await repo.updateDonationStatusInTx(tx, donation.id, nextDonationStatus);

        const recipientId = isReceiverOwner ? donation.donorId : current.receiverId;
        const baseMsg = isReceiverOwner
          ? `${current.receiver.organizationName} cancelled their reservation of ${Number(current.reservedQuantity)} ${donation.unit.toLowerCase()} for "${donation.title}". Stock has been released.`
          : `Your reservation of ${Number(current.reservedQuantity)} ${donation.unit.toLowerCase()} for "${donation.title}" was cancelled by the donor.`;

        await repo.createNotificationInTx(tx, {
          userId: recipientId,
          title: 'Reservation Cancelled',
          message: reason ? `${baseMsg} Reason: ${reason}` : baseMsg,
        });

        return {
          reservation: serializeReservation(updatedReservation),
          remainingQuantity: qtys.remainingQuantity,
          donationStatus: nextDonationStatus,
        };
      });
    },
  };
}

export const reservationService = createReservationService();
