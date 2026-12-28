import { Router } from 'express';
import { analyticsController } from '../controllers/analytics.controller.js';
import { authenticate } from '../middleware/auth.js';
import { authorizeRoles } from '../middleware/authorize.js';

const router = Router();

router.use(authenticate);

router.get('/donor', authorizeRoles('DONOR'), analyticsController.donor);
router.get('/receiver', authorizeRoles('RECEIVER'), analyticsController.receiver);
router.get('/admin', authorizeRoles('ADMIN'), analyticsController.admin);
router.get('/impact', analyticsController.impact);

export default router;
