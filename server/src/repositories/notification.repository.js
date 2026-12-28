import { prisma } from '../config/prisma.js';

export const notificationRepository = {
  async findByUserPaginated(userId, { unreadOnly = false, page = 1, limit = 20 }) {
    const where = { userId };
    if (unreadOnly) where.isRead = false;

    const skip = (page - 1) * limit;
    const [items, total, unreadCount] = await prisma.$transaction([
      prisma.notification.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      prisma.notification.count({ where }),
      prisma.notification.count({ where: { userId, isRead: false } }),
    ]);

    return {
      items,
      total,
      unreadCount,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1,
    };
  },

  findByIdAndUser(id, userId) {
    return prisma.notification.findFirst({
      where: { id, userId },
    });
  },

  markAsRead(id) {
    return prisma.notification.update({
      where: { id },
      data: { isRead: true },
    });
  },

  markAllAsRead(userId) {
    return prisma.notification.updateMany({
      where: { userId, isRead: false },
      data: { isRead: true },
    });
  },
};
