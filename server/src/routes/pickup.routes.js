import { Router } from 'express';
import { pickupController } from '../controllers/pickup.controller.js';
import { authenticate } from '../middleware/auth.js';
import { authorizeRoles } from '../middleware/authorize.js';
import { validate } from '../middleware/validate.js';
import { uuidParamSchema } from '../validators/admin.validator.js';
import {
  listPickupsQuerySchema,
  schedulePickupSchema,
  updatePickupStatusSchema,
  verifyPickupCodeSchema,
} from '../validators/pickup.validator.js';

const router = Router();

router.use(authenticate);

router.post('/', validate(schedulePickupSchema), pickupController.schedule);
router.get('/my', validate(listPickupsQuerySchema, 'query'), pickupController.listMine);
router.get('/:id', validate(uuidParamSchema, 'params'), pickupController.getById);

router.patch(
  '/:id/verify',
  authorizeRoles('DONOR', 'ADMIN'),
  validate(uuidParamSchema, 'params'),
  validate(verifyPickupCodeSchema),
  pickupController.verify
);

router.patch(
  '/:id/status',
  validate(uuidParamSchema, 'params'),
  validate(updatePickupStatusSchema),
  pickupController.updateStatus
);

export default router;
