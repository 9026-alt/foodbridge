import { Prisma } from '@prisma/client';
import { prisma } from '../config/prisma.js';
import { ACTIVE_RESERVATION_STATUSES } from '../config/constants.js';

const donationInclude = {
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
  reservations: {
    select: {
      id: true,
      receiverId: true,
      reservedQuantity: true,
      status: true,
      reservedAt: true,
    },
  },
};

export const donationRepository = {
  countByDonor(donorId) {
    return prisma.donation.count({ where: { donorId } });
  },

  countAvailable() {
    return prisma.donation.count({
      where: {
        isPublished: true,
        status: { in: ['AVAILABLE', 'PARTIALLY_RESERVED'] },
        expiryAt: { gt: new Date() },
      },
    });
  },

  findAddressByIdAndUser(addressId, userId) {
    return prisma.address.findFirst({
      where: { id: addressId, userId },
    });
  },

  findPrimaryAddress(userId) {
    return prisma.address.findFirst({
      where: { userId },
      orderBy: [{ isPrimary: 'desc' }, { createdAt: 'asc' }],
    });
  },

  createWithOptionalAddress({ donationData, newAddressData }) {
    return prisma.$transaction(async (tx) => {
      let pickupAddressId = donationData.pickupAddressId;

      if (newAddressData) {
        const createdAddress = await tx.address.create({
          data: newAddressData,
        });
        pickupAddressId = createdAddress.id;
      }

      return tx.donation.create({
        data: {
          ...donationData,
          pickupAddressId,
        },
        include: donationInclude,
      });
    });
  },

  findById(id) {
    return prisma.donation.findUnique({
      where: { id },
      include: {
        ...donationInclude,
        reservations: {
          include: {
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
          },
          orderBy: { reservedAt: 'desc' },
        },
      },
    });
  },

  async findManyPaginated({
    donorId,
    search,
    foodCategory,
    city,
    minQuantity,
    maxQuantity,
    expiringBefore,
    expiringAfter,
    status,
    publishedOnly = true,
    excludeExpired = true,
    sort = 'newest',
    page = 1,
    limit = 12,
  }) {
    const where = {};

    if (donorId) {
      where.donorId = donorId;
    }
    if (publishedOnly) {
      where.isPublished = true;
    }
    if (foodCategory) {
      where.foodCategory = foodCategory;
    }
    if (status) {
      where.status = status;
    } else if (excludeExpired && !donorId) {
      where.status = { in: ['AVAILABLE', 'PARTIALLY_RESERVED', 'FULLY_RESERVED'] };
    }
    if (excludeExpired && !donorId) {
      where.expiryAt = { gt: new Date() };
    }
    if (expiringBefore || expiringAfter) {
      where.expiryAt = {
        ...(where.expiryAt || {}),
        ...(expiringBefore ? { lte: expiringBefore } : {}),
        ...(expiringAfter ? { gte: expiringAfter } : {}),
      };
    }
    if (minQuantity !== undefined || maxQuantity !== undefined) {
      where.quantity = {
        ...(minQuantity !== undefined ? { gte: minQuantity } : {}),
        ...(maxQuantity !== undefined ? { lte: maxQuantity } : {}),
      };
    }
    if (search) {
      where.OR = [
        { title: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
      ];
    }
    if (city) {
      where.pickupAddress = {
        city: { contains: city, mode: 'insensitive' },
      };
    }

    let orderBy = [{ createdAt: 'desc' }];
    if (sort === 'expiring_soon') {
      orderBy = [{ expiryAt: 'asc' }];
    } else if (sort === 'quantity_desc') {
      orderBy = [{ quantity: 'desc' }];
    }

    const skip = (page - 1) * limit;
    const [items, total] = await prisma.$transaction([
      prisma.donation.findMany({
        where,
        skip,
        take: limit,
        orderBy,
        include: donationInclude,
      }),
      prisma.donation.count({ where }),
    ]);

    return {
      items,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1,
    };
  },

  updateById(id, data) {
    return prisma.donation.update({
      where: { id },
      data,
      include: donationInclude,
    });
  },

  updateWithLock(id, updater) {
    return prisma.$transaction(async (tx) => {
      const rows = await tx.$queryRaw(
        Prisma.sql`
          SELECT "id", "donor_id" AS "donorId", "quantity", "expiry_at" AS "expiryAt",
                 "prepared_at" AS "preparedAt", "pickup_deadline" AS "pickupDeadline",
                 "status", "is_published" AS "isPublished"
          FROM "donations"
          WHERE "id" = ${id}::uuid
          FOR UPDATE
        `
      );
      const locked = rows[0] || null;
      if (!locked) return null;

      const reservations = await tx.reservation.findMany({
        where: { donationId: id },
        select: { id: true, reservedQuantity: true, status: true },
      });

      const updateData = await updater(locked, reservations, tx);
      if (!updateData) return null;

      return tx.donation.update({
        where: { id },
        data: updateData,
        include: donationInclude,
      });
    });
  },

  countActiveReservations(donationId) {
    return prisma.reservation.count({
      where: {
        donationId,
        status: { in: ACTIVE_RESERVATION_STATUSES },
      },
    });
  },

  async findExpiringSoon(withinHours = 2) {
    const now = new Date();
    const windowEnd = new Date(now.getTime() + withinHours * 60 * 60 * 1000);
    return prisma.donation.findMany({
      where: {
        isPublished: true,
        status: { in: ['AVAILABLE', 'PARTIALLY_RESERVED'] },
        expiryAt: { gt: now, lte: windowEnd },
      },
      include: {
        donor: { select: { id: true, organizationName: true } },
      },
    });
  },

  markOverdueAsExpired(now = new Date()) {
    return prisma.donation.updateMany({
      where: {
        status: { in: ['AVAILABLE', 'PARTIALLY_RESERVED', 'FULLY_RESERVED'] },
        expiryAt: { lte: now },
      },
      data: { status: 'EXPIRED' },
    });
  },

  findDiscoverableForMatching({ boundingBox, foodCategory, search }) {
    const where = {
      isPublished: true,
      status: { in: ['AVAILABLE', 'PARTIALLY_RESERVED'] },
      expiryAt: { gt: new Date() },
    };

    if (foodCategory) {
      where.foodCategory = foodCategory;
    }

    if (search) {
      where.OR = [
        { title: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
      ];
    }

    if (boundingBox) {
      where.pickupAddress = {
        latitude: { gte: boundingBox.minLat, lte: boundingBox.maxLat },
        longitude: { gte: boundingBox.minLng, lte: boundingBox.maxLng },
      };
    }

    return prisma.donation.findMany({
      where,
      include: {
        donor: {
          // Privacy-safe public donor info (no email/phone exposed in discovery)
          select: {
            id: true,
            organizationName: true,
            organizationType: true,
            verificationStatus: true,
          },
        },
        pickupAddress: {
          select: {
            id: true,
            address: true,
            city: true,
            latitude: true,
            longitude: true,
          },
        },
        reservations: {
          select: {
            reservedQuantity: true,
            status: true,
          },
        },
      },
      orderBy: { expiryAt: 'asc' },
      take: 200,
    });
  },
};
