import { prisma } from '../config/prisma.js';

export const userRepository = {
  findByEmail(email) {
    return prisma.user.findUnique({
      where: { email: email.toLowerCase() },
      include: {
        addresses: { orderBy: [{ isPrimary: 'desc' }, { createdAt: 'asc' }] },
      },
    });
  },

  findByIdWithAddresses(id) {
    return prisma.user.findUnique({
      where: { id },
      include: {
        addresses: { orderBy: [{ isPrimary: 'desc' }, { createdAt: 'asc' }] },
      },
    });
  },

  createWithAddressAndWelcome({ userData, addressData, welcomeNotification }) {
    return prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: userData,
      });

      const address = await tx.address.create({
        data: {
          ...addressData,
          userId: user.id,
          isPrimary: true,
        },
      });

      if (welcomeNotification) {
        await tx.notification.create({
          data: {
            userId: user.id,
            title: welcomeNotification.title,
            message: welcomeNotification.message,
          },
        });
      }

      return { ...user, addresses: [address] };
    });
  },

  updateProfileWithAddress(userId, userData, addressData) {
    return prisma.$transaction(async (tx) => {
      if (Object.keys(userData).length > 0) {
        await tx.user.update({
          where: { id: userId },
          data: userData,
        });
      }

      if (addressData && Object.keys(addressData).length > 0) {
        const primary = await tx.address.findFirst({
          where: { userId, isPrimary: true },
        });
        if (primary) {
          await tx.address.update({
            where: { id: primary.id },
            data: addressData,
          });
        } else {
          await tx.address.create({
            data: {
              userId,
              isPrimary: true,
              address: addressData.address ?? '',
              city: addressData.city ?? '',
              latitude: addressData.latitude ?? 0,
              longitude: addressData.longitude ?? 0,
            },
          });
        }
      }

      return tx.user.findUnique({
        where: { id: userId },
        include: {
          addresses: { orderBy: [{ isPrimary: 'desc' }, { createdAt: 'asc' }] },
        },
      });
    });
  },

  updatePasswordHash(userId, passwordHash) {
    return prisma.user.update({
      where: { id: userId },
      data: { passwordHash },
    });
  },

  async findManyPaginated({ role, verificationStatus, search, page = 1, limit = 20 }) {
    const where = {};
    if (role) where.role = role;
    if (verificationStatus) where.verificationStatus = verificationStatus;
    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
        { organizationName: { contains: search, mode: 'insensitive' } },
      ];
    }

    const skip = (page - 1) * limit;
    const [items, total] = await prisma.$transaction([
      prisma.user.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          addresses: { orderBy: [{ isPrimary: 'desc' }, { createdAt: 'asc' }] },
        },
      }),
      prisma.user.count({ where }),
    ]);

    return { items, total, page, limit, totalPages: Math.ceil(total / limit) || 1 };
  },

  updateVerificationStatusWithNotification(userId, status, notification, { actorId = null, note = null } = {}) {
    return prisma.$transaction(async (tx) => {
      const updated = await tx.user.update({
        where: { id: userId },
        data: {
          verificationStatus: status,
          verificationNote: note,
        },
        include: {
          addresses: { orderBy: [{ isPrimary: 'desc' }, { createdAt: 'asc' }] },
        },
      });

      if (notification) {
        await tx.notification.create({
          data: {
            userId,
            title: notification.title,
            message: notification.message,
          },
        });
      }

      await tx.auditLog.create({
        data: {
          actorId,
          action: `ORG_VERIFICATION_${status}`,
          entityType: 'USER',
          entityId: userId,
          metadata: { status, note },
        },
      });

      return updated;
    });
  },

  updateVerificationDocument(userId, { url, name }) {
    return prisma.user.update({
      where: { id: userId },
      data: {
        verificationDocumentUrl: url,
        verificationDocumentName: name,
      },
      include: {
        addresses: { orderBy: [{ isPrimary: 'desc' }, { createdAt: 'asc' }] },
      },
    });
  },

  async getAdminStats() {
    const [
      totalUsers,
      donors,
      receivers,
      pendingVerifications,
      verifiedOrgs,
      totalDonations,
      openReports,
    ] = await prisma.$transaction([
      prisma.user.count({ where: { role: { not: 'ADMIN' } } }),
      prisma.user.count({ where: { role: 'DONOR' } }),
      prisma.user.count({ where: { role: 'RECEIVER' } }),
      prisma.user.count({ where: { role: { not: 'ADMIN' }, verificationStatus: 'PENDING' } }),
      prisma.user.count({ where: { role: { not: 'ADMIN' }, verificationStatus: 'VERIFIED' } }),
      prisma.donation.count(),
      prisma.report.count({ where: { status: 'OPEN' } }),
    ]);

    return {
      totalUsers,
      donors,
      receivers,
      pendingVerifications,
      verifiedOrgs,
      totalDonations,
      openReports,
    };
  },
};
