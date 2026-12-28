import { Prisma } from '@prisma/client';
import { prisma } from '../config/prisma.js';

const pickupInclude = {
  reservation: {
    include: {
      receiver: {
        select: {
          id: true,
          name: true,
          phone: true,
          organizationName: true,
          organizationType: true,
        },
      },
      donation: {
        include: {
          donor: {
            select: {
              id: true,
              name: true,
              phone: true,
              organizationName: true,
              organizationType: true,
            },
          },
          pickupAddress: true,
        },
      },
    },
  },
};

export const pickupRepository = {
  runInTransaction(callback) {
    return prisma.$transaction(callback, {
      isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted,
      maxWait: 5000,
      timeout: 10000,
    });
  },

  findReservationWithPickup(tx, reservationId) {
    return tx.reservation.findUnique({
      where: { id: reservationId },
      include: {
        pickup: true,
        receiver: {
          select: { id: true, name: true, organizationName: true },
        },
        donation: {
          select: {
            id: true,
            donorId: true,
            title: true,
            quantity: true,
            unit: true,
            expiryAt: true,
            pickupDeadline: true,
            status: true,
          },
        },
      },
    });
  },

  async lockDonationRow(tx, donationId) {
    const rows = await tx.$queryRaw(
      Prisma.sql`
        SELECT "id", "donor_id" AS "donorId", "quantity", "expiry_at" AS "expiryAt", "status"
        FROM "donations"
        WHERE "id" = ${donationId}::uuid
        FOR UPDATE
      `
    );
    return rows[0] || null;
  },

  createPickupInTx(tx, data) {
    return tx.pickup.create({
      data,
      include: pickupInclude,
    });
  },

  findById(id) {
    return prisma.pickup.findUnique({
      where: { id },
      include: pickupInclude,
    });
  },

  findByIdInTx(tx, id) {
    return tx.pickup.findUnique({
      where: { id },
      include: pickupInclude,
    });
  },

  updatePickupInTx(tx, id, data) {
    return tx.pickup.update({
      where: { id },
      data,
      include: pickupInclude,
    });
  },

  updateReservationStatusInTx(tx, reservationId, status) {
    return tx.reservation.update({
      where: { id: reservationId },
      data: { status },
    });
  },

  listDonationReservationsInTx(tx, donationId) {
    return tx.reservation.findMany({
      where: { donationId },
      select: { id: true, reservedQuantity: true, status: true },
    });
  },

  updateDonationStatusInTx(tx, donationId, status) {
    return tx.donation.update({
      where: { id: donationId },
      data: { status },
    });
  },

  createNotificationInTx(tx, { userId, title, message }) {
    return tx.notification.create({
      data: { userId, title, message },
    });
  },

  async findManyForUserPaginated(user, { status, page = 1, limit = 20 }) {
    const where = {};
    if (status) where.pickupStatus = status;

    if (user.role === 'RECEIVER') {
      where.reservation = { receiverId: user.id };
    } else if (user.role === 'DONOR') {
      where.reservation = { donation: { donorId: user.id } };
    }

    const skip = (page - 1) * limit;
    const [items, total] = await prisma.$transaction([
      prisma.pickup.findMany({
        where,
        skip,
        take: limit,
        orderBy: { scheduledAt: 'asc' },
        include: pickupInclude,
      }),
      prisma.pickup.count({ where }),
    ]);

    return {
      items,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1,
    };
  },
};
