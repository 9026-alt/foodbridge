import { adminService } from '../services/admin.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/response.js';

export const adminController = {
  getStats: asyncHandler(async (_req, res) => {
    const stats = await adminService.getStats();
    return sendSuccess(res, { data: { stats } });
  }),

  listUsers: asyncHandler(async (req, res) => {
    const { items, meta } = await adminService.listUsers(req.query);
    return sendSuccess(res, { data: { users: items }, meta });
  }),

  getOrganization: asyncHandler(async (req, res) => {
    const user = await adminService.getOrganizationById(req.params.id);
    return sendSuccess(res, { data: { user } });
  }),

  updateVerification: asyncHandler(async (req, res) => {
    const user = await adminService.updateVerificationStatus(
      req.params.id,
      req.body,
      req.user.id
    );
    return sendSuccess(res, {
      message: `Organization verification status updated to ${req.body.status}`,
      data: { user },
    });
  }),

  listDonations: asyncHandler(async (req, res) => {
    const { items, meta } = await adminService.listDonations({
      status: req.query.status,
      page: Number(req.query.page) || 1,
      limit: Math.min(100, Number(req.query.limit) || 20),
    });
    return sendSuccess(res, { data: { donations: items }, meta });
  }),

  listReservations: asyncHandler(async (req, res) => {
    const { items, meta } = await adminService.listReservations({
      status: req.query.status,
      page: Number(req.query.page) || 1,
      limit: Math.min(100, Number(req.query.limit) || 20),
    });
    return sendSuccess(res, { data: { reservations: items }, meta });
  }),

  listPickups: asyncHandler(async (req, res) => {
    const { items, meta } = await adminService.listPickups({
      status: req.query.status,
      page: Number(req.query.page) || 1,
      limit: Math.min(100, Number(req.query.limit) || 20),
    });
    return sendSuccess(res, { data: { pickups: items }, meta });
  }),

  listAuditLogs: asyncHandler(async (req, res) => {
    const { items, meta } = await adminService.listAuditLogs({
      entityType: req.query.entityType,
      page: Number(req.query.page) || 1,
      limit: Math.min(100, Number(req.query.limit) || 30),
    });
    return sendSuccess(res, { data: { auditLogs: items }, meta });
  }),
};
