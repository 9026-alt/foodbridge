import { prisma } from '../config/prisma.js';

const reportInclude = {
  reporter: {
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      organizationName: true,
    },
  },
  donation: {
    select: {
      id: true,
      title: true,
      status: true,
      donorId: true,
      donor: {
        select: {
          id: true,
          organizationName: true,
          verificationStatus: true,
        },
      },
    },
  },
};

export const reportRepository = {
  findDonationById(id) {
    return prisma.donation.findUnique({
      where: { id },
      select: { id: true, title: true, donorId: true },
    });
  },

  create(data) {
    return prisma.report.create({
      data,
      include: reportInclude,
    });
  },

  findById(id) {
    return prisma.report.findUnique({
      where: { id },
      include: reportInclude,
    });
  },

  async findManyPaginated({ reporterId, status, reason, page = 1, limit = 20 }) {
    const where = {};
    if (reporterId) where.reporterId = reporterId;
    if (status) where.status = status;
    if (reason) where.reason = reason;

    const skip = (page - 1) * limit;
    const [items, total] = await prisma.$transaction([
      prisma.report.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: reportInclude,
      }),
      prisma.report.count({ where }),
    ]);

    return {
      items,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1,
    };
  },

  resolveWithAuditAndNotification({ reportId, actorId, status, resolutionNote, reporterId, donationTitle }) {
    return prisma.$transaction(async (tx) => {
      const updated = await tx.report.update({
        where: { id: reportId },
        data: {
          status,
          resolutionNote: resolutionNote || null,
          resolvedAt: status === 'RESOLVED' || status === 'DISMISSED' ? new Date() : null,
        },
        include: reportInclude,
      });

      await tx.auditLog.create({
        data: {
          actorId,
          action: `REPORT_${status}`,
          entityType: 'REPORT',
          entityId: reportId,
          metadata: { status, resolutionNote: resolutionNote || null, donationTitle },
        },
      });

      await tx.notification.create({
        data: {
          userId: reporterId,
          title: `Report Update: ${status.replace('_', ' ')}`,
          message: resolutionNote
            ? `Your report regarding "${donationTitle}" is now ${status.replace('_', ' ')}. Note: ${resolutionNote}`
            : `Your report regarding "${donationTitle}" is now ${status.replace('_', ' ')}.`,
        },
      });

      return updated;
    });
  },
};
