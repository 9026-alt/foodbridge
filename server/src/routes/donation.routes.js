import { Router } from 'express';
import { donationController } from '../controllers/donation.controller.js';
import { authenticate } from '../middleware/auth.js';
import { authorizeRoles, requireVerifiedOrg } from '../middleware/authorize.js';
import { handleDonationImageUpload } from '../middleware/upload.js';
import { validate } from '../middleware/validate.js';
import { uuidParamSchema } from '../validators/admin.validator.js';
import {
  createDonationSchema,
  listDonationsQuerySchema,
  updateDonationSchema,
} from '../validators/donation.validator.js';
import { nearbyDonationsQuerySchema } from '../validators/pickup.validator.js';

const router = Router();

router.use(authenticate);

router.get('/', validate(listDonationsQuerySchema, 'query'), donationController.list);
router.get(
  '/nearby',
  validate(nearbyDonationsQuerySchema, 'query'),
  donationController.nearby
);
router.get('/:id', validate(uuidParamSchema, 'params'), donationController.getById);

router.post(
  '/',
  authorizeRoles('DONOR'),
  requireVerifiedOrg,
  handleDonationImageUpload,
  validate(createDonationSchema),
  donationController.create
);

router.put(
  '/:id',
  authorizeRoles('DONOR', 'ADMIN'),
  requireVerifiedOrg,
  validate(uuidParamSchema, 'params'),
  handleDonationImageUpload,
  validate(updateDonationSchema),
  donationController.update
);

router.delete(
  '/:id',
  authorizeRoles('DONOR', 'ADMIN'),
  validate(uuidParamSchema, 'params'),
  donationController.cancel
);

export default router;
