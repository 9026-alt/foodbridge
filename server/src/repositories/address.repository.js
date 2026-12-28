import { prisma } from '../config/prisma.js';

export const addressRepository = {
  findByUser(userId) {
    return prisma.address.findMany({
      where: { userId },
      orderBy: [{ isPrimary: 'desc' }, { createdAt: 'asc' }],
    });
  },

  findById(id) {
    return prisma.address.findUnique({ where: { id } });
  },
};
