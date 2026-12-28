import { prisma } from '../config/prisma.js';

export const auditRepository = {
  record({ actorId = null, action, entityType, entityId, metadata = null }, tx = prisma) {
    return tx.auditLog.create({
      data: {
        actorId,
        action,
        entityType,
        entityId: String(entityId),
        metadata,
      },
    });
  },

  async findManyPaginated({ entityType, actorId, page = 1, limit = 30 }) {
    const where = {};
    if (entityType) where.entityType = entityType;
    if (actorId) where.actorId = actorId;

    const skip = (page - 1) * limit;
    const [items, total] = await prisma.$transaction([
      prisma.auditLog.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          actor: {
            select: {
              id: true,
              name: true,
              email: true,
              role: true,
              organizationName: true,
            },
          },
        },
      }),
      prisma.auditLog.count({ where }),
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
