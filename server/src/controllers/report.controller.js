import { reportService } from '../services/report.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/response.js';

export const reportController = {
  create: asyncHandler(async (req, res) => {
    const report = await reportService.createReport(req.user, req.body);
    return sendSuccess(res, {
      statusCode: 201,
      message: 'Report submitted successfully. Our moderation team will review it shortly.',
      data: { report },
    });
  }),

  listMine: asyncHandler(async (req, res) => {
    const { items, meta } = await reportService.listMyReports(req.user.id, req.query);
    return sendSuccess(res, { data: { reports: items }, meta });
  }),

  listAll: asyncHandler(async (req, res) => {
    const { items, meta } = await reportService.listAllReports(req.query);
    return sendSuccess(res, { data: { reports: items }, meta });
  }),

  resolve: asyncHandler(async (req, res) => {
    const report = await reportService.resolveReport(req.params.id, req.user, req.body);
    return sendSuccess(res, {
      message: `Report updated to ${req.body.status}`,
      data: { report },
    });
  }),
};
