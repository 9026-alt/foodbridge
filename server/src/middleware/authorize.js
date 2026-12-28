import { VERIFICATION_STATUS, USER_ROLES } from '../config/constants.js';
import { ApiError } from '../utils/ApiError.js';

export function authorizeRoles(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(ApiError.unauthorized('Authentication required'));
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(
        ApiError.forbidden(
          `Access restricted to: ${allowedRoles.join(', ')}`,
          'ROLE_FORBIDDEN'
        )
      );
    }
    return next();
  };
}

export function requireVerifiedOrg(req, _res, next) {
  if (!req.user) {
    return next(ApiError.unauthorized('Authentication required'));
  }
  if (req.user.role === USER_ROLES.ADMIN) {
    return next();
  }
  if (req.user.verificationStatus !== VERIFICATION_STATUS.VERIFIED) {
    return next(
      ApiError.forbidden(
        'Your organization must be verified by an administrator before performing this action.',
        'ORG_NOT_VERIFIED'
      )
    );
  }
  return next();
}
