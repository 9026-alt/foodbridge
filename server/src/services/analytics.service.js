import { analyticsRepository } from '../repositories/analytics.repository.js';

export function createAnalyticsService(repo = analyticsRepository) {
  return {
    getDonorDashboard(donorId) {
      return repo.getDonorAnalytics(donorId);
    },

    getReceiverDashboard(receiverId) {
      return repo.getReceiverAnalytics(receiverId);
    },

    getAdminDashboard() {
      return repo.getAdminAnalytics();
    },

    getImpactOverview() {
      return repo.getImpactAnalytics();
    },
  };
}

export const analyticsService = createAnalyticsService();
