import { Router } from 'express';
import { reservationController } from '../controllers/reservation.controller.js';
import { authenticate } from '../middleware/auth.js';
import { authorizeRoles, requireVerifiedOrg } from '../middleware/authorize.js';
import { validate } from '../middleware/validate.js';
import { uuidParamSchema } from '../validators/admin.validator.js';
import {
  cancelReservationSchema,
  createReservationSchema,
  listReservationsQuerySchema,
  updateReservationStatusSchema,
} from '../validators/reservation.validator.js';

const router = Router();

router.use(authenticate);

router.post(
  '/',
  authorizeRoles('RECEIVER'),
  requireVerifiedOrg,
  validate(createReservationSchema),
  reservationController.create
);

router.get(
  '/my',
  authorizeRoles('RECEIVER'),
  validate(listReservationsQuerySchema, 'query'),
  reservationController.listMine
);

router.get(
  '/incoming',
  authorizeRoles('DONOR'),
  validate(listReservationsQuerySchema, 'query'),
  reservationController.listIncoming
);

router.patch(
  '/:id/status',
  authorizeRoles('DONOR', 'ADMIN'),
  validate(uuidParamSchema, 'params'),
  validate(updateReservationStatusSchema),
  reservationController.updateStatus
);

router.patch(
  '/:id/cancel',
  authorizeRoles('RECEIVER', 'DONOR', 'ADMIN'),
  validate(uuidParamSchema, 'params'),
  validate(cancelReservationSchema),
  reservationController.cancel
);

export default router;
