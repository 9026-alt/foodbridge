import { Router } from 'express';
import { adminController } from '../controllers/admin.controller.js';
import { authenticate } from '../middleware/auth.js';
import { authorizeRoles } from '../middleware/authorize.js';
import { validate } from '../middleware/validate.js';
import {
  listUsersQuerySchema,
  updateVerificationSchema,
  uuidParamSchema,
} from '../validators/admin.validator.js';

const router = Router();

router.use(authenticate, authorizeRoles('ADMIN'));

router.get('/stats', adminController.getStats);
router.get('/users', validate(listUsersQuerySchema, 'query'), adminController.listUsers);
router.get('/users/:id', validate(uuidParamSchema, 'params'), adminController.getOrganization);
router.patch(
  '/users/:id/verification',
  validate(uuidParamSchema, 'params'),
  validate(updateVerificationSchema),
  adminController.updateVerification
);

router.get('/donations', adminController.listDonations);
router.get('/reservations', adminController.listReservations);
router.get('/pickups', adminController.listPickups);
router.get('/audit-logs', adminController.listAuditLogs);

export default router;
