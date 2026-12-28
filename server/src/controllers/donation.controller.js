import { donationService } from '../services/donation.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/response.js';

export const donationController = {
  create: asyncHandler(async (req, res) => {
    const donation = await donationService.createDonation(req.user, req.body, req.file);
    return sendSuccess(res, {
      statusCode: 201,
      message: donation.isPublished
        ? 'Donation published successfully'
        : 'Donation saved as draft',
      data: { donation },
    });
  }),

  list: asyncHandler(async (req, res) => {
    const { items, meta } = await donationService.listDonations(req.user, req.query);
    return sendSuccess(res, {
      data: { donations: items },
      meta,
    });
  }),

  getById: asyncHandler(async (req, res) => {
    const donation = await donationService.getDonationById(req.params.id, req.user);
    return sendSuccess(res, {
      data: { donation },
    });
  }),

  update: asyncHandler(async (req, res) => {
    const donation = await donationService.updateDonation(
      req.params.id,
      req.user,
      req.body,
      req.file
    );
    return sendSuccess(res, {
      message: 'Donation updated successfully',
      data: { donation },
    });
  }),

  cancel: asyncHandler(async (req, res) => {
    const donation = await donationService.cancelDonation(req.params.id, req.user);
    return sendSuccess(res, {
      message: 'Donation cancelled successfully',
      data: { donation },
    });
  }),

  nearby: asyncHandler(async (req, res) => {
    const { items, meta } = await donationService.discoverNearby(req.user, req.query);
    return sendSuccess(res, {
      data: { donations: items },
      meta,
    });
  }),
};
