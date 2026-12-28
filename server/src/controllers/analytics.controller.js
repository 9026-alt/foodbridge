import { analyticsService } from '../services/analytics.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/response.js';

export const analyticsController = {
  donor: asyncHandler(async (req, res) => {
    const analytics = await analyticsService.getDonorDashboard(req.user.id);
    return sendSuccess(res, { data: { analytics } });
  }),

  receiver: asyncHandler(async (req, res) => {
    const analytics = await analyticsService.getReceiverDashboard(req.user.id);
    return sendSuccess(res, { data: { analytics } });
  }),

  admin: asyncHandler(async (_req, res) => {
    const analytics = await analyticsService.getAdminDashboard();
    return sendSuccess(res, { data: { analytics } });
  }),

  impact: asyncHandler(async (_req, res) => {
    const impact = await analyticsService.getImpactOverview();
    return sendSuccess(res, { data: { impact } });
  }),
};
