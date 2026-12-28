import { pickupService } from '../services/pickup.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/response.js';

export const pickupController = {
  schedule: asyncHandler(async (req, res) => {
    const result = await pickupService.schedulePickup(req.user, req.body);
    return sendSuccess(res, {
      statusCode: 201,
      message: 'Pickup scheduled successfully',
      data: result,
    });
  }),

  listMine: asyncHandler(async (req, res) => {
    const { items, meta } = await pickupService.listMyPickups(req.user, req.query);
    return sendSuccess(res, {
      data: { pickups: items },
      meta,
    });
  }),

  getById: asyncHandler(async (req, res) => {
    const pickup = await pickupService.getPickupById(req.params.id, req.user);
    return sendSuccess(res, { data: { pickup } });
  }),

  verify: asyncHandler(async (req, res) => {
    const result = await pickupService.verifyAndCompletePickup(
      req.params.id,
      req.user,
      req.body
    );
    return sendSuccess(res, {
      message: 'Pickup verified and completed successfully',
      data: result,
    });
  }),

  updateStatus: asyncHandler(async (req, res) => {
    const result = await pickupService.updatePickupStatus(
      req.params.id,
      req.user,
      req.body
    );
    return sendSuccess(res, {
      message: `Pickup status updated to ${req.body.status}`,
      data: result,
    });
  }),
};
