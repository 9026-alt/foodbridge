import { Router } from 'express';
import { userController } from '../controllers/user.controller.js';
import { authenticate } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { handleVerificationDocUpload } from '../middleware/upload.js';
import { changePasswordSchema, updateProfileSchema } from '../validators/user.validator.js';

const router = Router();

router.use(authenticate);

router.get('/profile', userController.getProfile);
router.patch('/profile', validate(updateProfileSchema), userController.updateProfile);
router.post('/change-password', validate(changePasswordSchema), userController.changePassword);
router.post(
  '/verification-document',
  handleVerificationDocUpload,
  userController.uploadVerificationDocument
);
router.get('/dashboard-summary', userController.getDashboardSummary);

export default router;
