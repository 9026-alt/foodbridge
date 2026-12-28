import { reservationService } from '../services/reservation.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/response.js';

export const reservationController = {
  create: asyncHandler(async (req, res) => {
    const result = await reservationService.createReservation(req.user, req.body);
    return sendSuccess(res, {
      statusCode: 201,
      message: 'Reservation request created successfully',
      data: result,
    });
  }),

  listMine: asyncHandler(async (req, res) => {
    const { items, meta } = await reservationService.getMyReservations(
      req.user.id,
      req.query
    );
    return sendSuccess(res, {
      data: { reservations: items },
      meta,
    });
  }),

  listIncoming: asyncHandler(async (req, res) => {
    const { items, meta } = await reservationService.getIncomingReservations(
      req.user.id,
      req.query
    );
    return sendSuccess(res, {
      data: { reservations: items },
      meta,
    });
  }),

  updateStatus: asyncHandler(async (req, res) => {
    const result = await reservationService.updateReservationStatus(
      req.params.id,
      req.user,
      req.body
    );
    return sendSuccess(res, {
      message: `Reservation marked as ${req.body.status}`,
      data: result,
    });
  }),

  cancel: asyncHandler(async (req, res) => {
    const result = await reservationService.cancelReservation(
      req.params.id,
      req.user,
      req.body
    );
    return sendSuccess(res, {
      message: 'Reservation cancelled and stock released',
      data: result,
    });
  }),
};
