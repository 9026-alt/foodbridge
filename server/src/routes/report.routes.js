import { Router } from 'express';
import { reportController } from '../controllers/report.controller.js';
import { authenticate } from '../middleware/auth.js';
import { authorizeRoles } from '../middleware/authorize.js';
import { validate } from '../middleware/validate.js';
import { uuidParamSchema } from '../validators/admin.validator.js';
import {
  createReportSchema,
  listReportsQuerySchema,
  resolveReportSchema,
} from '../validators/report.validator.js';

const router = Router();

router.use(authenticate);

router.post('/', validate(createReportSchema), reportController.create);
router.get('/my', validate(listReportsQuerySchema, 'query'), reportController.listMine);

router.get(
  '/',
  authorizeRoles('ADMIN'),
  validate(listReportsQuerySchema, 'query'),
  reportController.listAll
);

router.patch(
  '/:id/resolve',
  authorizeRoles('ADMIN'),
  validate(uuidParamSchema, 'params'),
  validate(resolveReportSchema),
  reportController.resolve
);

export default router;
