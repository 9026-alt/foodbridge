import { Prisma } from '@prisma/client';
import { prisma } from '../config/prisma.js';

const reservationInclude = {
  donation: {
    include: {
      donor: {
        select: {
          id: true,
          name: true,
          email: true,
          phone: true,
          organizationName: true,
          organizationType: true,
          verificationStatus: true,
        },
      },
      pickupAddress: true,
    },
  },
  receiver: {
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      organizationName: true,
      organizationType: true,
      verificationStatus: true,
    },
  },
};

export const reservationRepository = {
  /**
   * Executes a callback inside a PostgreSQL transaction.
   * Row-level locking (`SELECT ... FOR UPDATE`) serializes concurrent writers
   * on the exact same donation row without forcing unnecessary global locks.
   */
  runInTransaction(callback) {
    return prisma.$transaction(callback, {
      isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted,
      maxWait: 5000,
      timeout: 10000,
    });
  },

  async lockDonationRow(tx, donationId) {
    const rows = await tx.$queryRaw(
      Prisma.sql`
        SELECT
          d."id",
          d."donor_id" AS "donorId",
          d."title",
          d."quantity",
          d."unit",
          d."expiry_at" AS "expiryAt",
          d."pickup_deadline" AS "pickupDeadline",
          d."is_published" AS "isPublished",
          d."status",
          u."verification_status" AS "donorVerificationStatus"
        FROM "donations" d
        INNER JOIN "users" u ON u."id" = d."donor_id"
        WHERE d."id" = ${donationId}::uuid
        FOR UPDATE OF d
      `
    );
    return rows[0] || null;
  },

  getReceiverVerification(tx, receiverId) {
    return tx.user.findUnique({
      where: { id: receiverId },
      select: {
        id: true,
        name: true,
        organizationName: true,
        role: true,
        verificationStatus: true,
      },
    });
  },

  listDonationReservationsInTx(tx, donationId) {
    return tx.reservation.findMany({
      where: { donationId },
      select: {
        id: true,
        reservedQuantity: true,
        status: true,
      },
    });
  },

  createReservationInTx(tx, data) {
    return tx.reservation.create({
      data,
      include: reservationInclude,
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

  findByIdInTx(tx, reservationId) {
    return tx.reservation.findUnique({
      where: { id: reservationId },
      include: reservationInclude,
    });
  },

  findById(reservationId) {
    return prisma.reservation.findUnique({
      where: { id: reservationId },
      include: reservationInclude,
    });
  },

  updateStatusInTx(tx, reservationId, status) {
    return tx.reservation.update({
      where: { id: reservationId },
      data: { status },
      include: reservationInclude,
    });
  },

  async findByReceiverPaginated(receiverId, { status, page = 1, limit = 20 }) {
    const where = { receiverId };
    if (status) where.status = status;

    const skip = (page - 1) * limit;
    const [items, total] = await prisma.$transaction([
      prisma.reservation.findMany({
        where,
        skip,
        take: limit,
        orderBy: { reservedAt: 'desc' },
        include: reservationInclude,
      }),
      prisma.reservation.count({ where }),
    ]);

    return {
      items,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1,
    };
  },

  async findByDonorPaginated(donorId, { status, donationId, page = 1, limit = 20 }) {
    const where = {
      donation: { donorId },
    };
    if (status) where.status = status;
    if (donationId) where.donationId = donationId;

    const skip = (page - 1) * limit;
    const [items, total] = await prisma.$transaction([
      prisma.reservation.findMany({
        where,
        skip,
        take: limit,
        orderBy: { reservedAt: 'desc' },
        include: reservationInclude,
      }),
      prisma.reservation.count({ where }),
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
