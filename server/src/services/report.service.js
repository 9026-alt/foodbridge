import { reportRepository } from '../repositories/report.repository.js';
import { ApiError } from '../utils/ApiError.js';

export function createReportService(repo = reportRepository) {
  return {
    async createReport(reporter, { donationId, reason, description }) {
      const donation = await repo.findDonationById(donationId);
      if (!donation) {
        throw ApiError.notFound('Donation not found');
      }

      return repo.create({
        reporterId: reporter.id,
        donationId: donation.id,
        reason,
        description,
        status: 'OPEN',
      });
    },

    async listMyReports(reporterId, query) {
      const result = await repo.findManyPaginated({ reporterId, ...query });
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

    async listAllReports(query) {
      const result = await repo.findManyPaginated(query);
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

    async resolveReport(reportId, adminUser, { status, resolutionNote }) {
      const existing = await repo.findById(reportId);
      if (!existing) {
        throw ApiError.notFound('Report not found');
      }

      return repo.resolveWithAuditAndNotification({
        reportId,
        actorId: adminUser.id,
        status,
        resolutionNote,
        reporterId: existing.reporterId,
        donationTitle: existing.donation.title,
      });
    },
  };
}

export const reportService = createReportService();
