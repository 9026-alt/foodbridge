import { userRepository } from '../repositories/user.repository.js';
import { auditRepository } from '../repositories/audit.repository.js';
import { prisma } from '../config/prisma.js';
import { ApiError } from '../utils/ApiError.js';
import { sanitizeUser } from '../utils/response.js';
import { serializeDonation } from '../utils/donationStatus.js';

const STATUS_MESSAGES = {
  VERIFIED: 'Your organization has been verified by FoodBridge. You now have full access to redistribution features.',
  REJECTED: 'Your organization verification request was not approved. Please review your profile details and contact support.',
  SUSPENDED: 'Your organization account has been temporarily suspended. Please contact FoodBridge support for assistance.',
  PENDING: 'Your organization verification status has been moved back to pending review.',
};

export const adminService = {
  async listUsers(query) {
    const result = await userRepository.findManyPaginated(query);
    return {
      items: result.items.map(sanitizeUser),
      meta: {
        total: result.total,
        page: result.page,
        limit: result.limit,
        totalPages: result.totalPages,
      },
    };
  },

  async getOrganizationById(id) {
    const user = await userRepository.findByIdWithAddresses(id);
    if (!user) throw ApiError.notFound('Organization not found');
    return sanitizeUser(user);
  },

  async updateVerificationStatus(targetUserId, { status, note }, actorId = null) {
    const existing = await userRepository.findByIdWithAddresses(targetUserId);
    if (!existing) {
      throw ApiError.notFound('Organization not found');
    }
    if (existing.role === 'ADMIN') {
      throw ApiError.badRequest('Cannot modify verification status of an administrator account');
    }

    const message = note
      ? `${STATUS_MESSAGES[status]} Note: ${note}`
      : STATUS_MESSAGES[status];

    const updated = await userRepository.updateVerificationStatusWithNotification(
      targetUserId,
      status,
      {
        title: `Verification Status: ${status}`,
        message,
      },
      { actorId, note: note || null }
    );

    return sanitizeUser(updated);
  },

  async getStats() {
    return userRepository.getAdminStats();
  },

  async listDonations({ status, page = 1, limit = 20 }) {
    const where = {};
    if (status) where.status = status;
    const skip = (page - 1) * limit;
    const [items, total] = await prisma.$transaction([
      prisma.donation.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          donor: { select: { id: true, name: true, organizationName: true } },
          pickupAddress: true,
          reservations: { select: { reservedQuantity: true, status: true } },
        },
      }),
      prisma.donation.count({ where }),
    ]);
    return {
      items: items.map(serializeDonation),
      meta: { total, page, limit, totalPages: Math.ceil(total / limit) || 1 },
    };
  },

  async listReservations({ status, page = 1, limit = 20 }) {
    const where = {};
    if (status) where.status = status;
    const skip = (page - 1) * limit;
    const [items, total] = await prisma.$transaction([
      prisma.reservation.findMany({
        where,
        skip,
        take: limit,
        orderBy: { reservedAt: 'desc' },
        include: {
          receiver: { select: { id: true, name: true, organizationName: true } },
          donation: {
            select: {
              id: true,
              title: true,
              unit: true,
              donor: { select: { id: true, organizationName: true } },
            },
          },
        },
      }),
      prisma.reservation.count({ where }),
    ]);
    return {
      items: items.map((r) => ({ ...r, reservedQuantity: Number(r.reservedQuantity) })),
      meta: { total, page, limit, totalPages: Math.ceil(total / limit) || 1 },
    };
  },

  async listPickups({ status, page = 1, limit = 20 }) {
    const where = {};
    if (status) where.pickupStatus = status;
    const skip = (page - 1) * limit;
    const [items, total] = await prisma.$transaction([
      prisma.pickup.findMany({
        where,
        skip,
        take: limit,
        orderBy: { scheduledAt: 'desc' },
        select: {
          id: true,
          reservationId: true,
          scheduledAt: true,
          completedAt: true,
          pickupStatus: true,
          confirmationCodeHint: true,
          notes: true,
          reservation: {
            select: {
              reservedQuantity: true,
              receiver: { select: { organizationName: true } },
              donation: {
                select: {
                  id: true,
                  title: true,
                  unit: true,
                  donor: { select: { organizationName: true } },
                },
              },
            },
          },
        },
      }),
      prisma.pickup.count({ where }),
    ]);
    return {
      items,
      meta: { total, page, limit, totalPages: Math.ceil(total / limit) || 1 },
    };
  },

  async listAuditLogs(query) {
    const result = await auditRepository.findManyPaginated(query);
    return {
      items: result.items,
      meta: {
        total: result.total,
        page: result.page,
        limit: result.limit,
        totalPages: result.totalPages,
      },
    };
  },
};
