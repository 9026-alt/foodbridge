import { userService } from '../services/user.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/response.js';

export const userController = {
  getProfile: asyncHandler(async (req, res) => {
    const user = await userService.getProfile(req.user.id);
    return sendSuccess(res, { data: { user } });
  }),

  updateProfile: asyncHandler(async (req, res) => {
    const user = await userService.updateProfile(req.user, req.body);
    return sendSuccess(res, {
      message: 'Profile updated successfully',
      data: { user },
    });
  }),

  changePassword: asyncHandler(async (req, res) => {
    await userService.changePassword(req.user.id, req.body);
    return sendSuccess(res, {
      message: 'Password updated successfully',
    });
  }),

  getDashboardSummary: asyncHandler(async (req, res) => {
    const summary = await userService.getDashboardSummary(req.user);
    return sendSuccess(res, { data: { summary } });
  }),

  uploadVerificationDocument: asyncHandler(async (req, res) => {
    const user = await userService.uploadVerificationDocument(req.user.id, req.file);
    return sendSuccess(res, {
      message: 'Verification document uploaded successfully',
      data: { user },
    });
  }),
};
