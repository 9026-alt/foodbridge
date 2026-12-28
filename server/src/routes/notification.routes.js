import { Router } from 'express';
import { notificationController } from '../controllers/notification.controller.js';
import { authenticate } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  notificationIdParamSchema,
  notificationQuerySchema,
} from '../validators/notification.validator.js';

const router = Router();

router.use(authenticate);

router.get('/', validate(notificationQuerySchema, 'query'), notificationController.list);
router.patch('/read-all', notificationController.markAllRead);
router.patch(
  '/:id/read',
  validate(notificationIdParamSchema, 'params'),
  notificationController.markRead
);

export default router;
