import { Router } from 'express';
import { authenticate } from '../middleware/auth.js';
import { authorizeRoles, requireVerifiedOrg } from '../middleware/authorize.js';
import { sendSuccess } from '../utils/response.js';

const router = Router();

/**
 * Phase 2 Boundary Routes
 * Demonstrates role + verification gating ready for full donation workflow.
 */
router.get('/donor/access-check', authenticate, authorizeRoles('DONOR'), requireVerifiedOrg, (req, res) => {
  return sendSuccess(res, {
    message: 'Verified donor access confirmed. Donation publishing unlocks in Phase 2.',
    data: { canPublishDonations: true, userId: req.user.id },
  });
});

router.get(
  '/receiver/access-check',
  authenticate,
  authorizeRoles('RECEIVER'),
  requireVerifiedOrg,
  (req, res) => {
    return sendSuccess(res, {
      message: 'Verified receiver access confirmed. Donation reservations unlock in Phase 2.',
      data: { canReserveDonations: true, userId: req.user.id },
    });
  }
);

export default router;
