import { env } from '../config/env.js';
import { AUTH_COOKIE_NAME } from '../config/constants.js';
import { ApiError } from '../utils/ApiError.js';
import { verifyAuthToken } from '../utils/jwt.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { userRepository } from '../repositories/user.repository.js';

function extractToken(req) {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    if (token) return token;
  }
  if (req.cookies?.[AUTH_COOKIE_NAME]) {
    return req.cookies[AUTH_COOKIE_NAME];
  }
  return null;
}

export const authenticate = asyncHandler(async (req, _res, next) => {
  const token = extractToken(req);
  if (!token) {
    throw ApiError.unauthorized('Authentication token is missing');
  }

  let decoded;
  try {
    decoded = verifyAuthToken(token, env.JWT_SECRET);
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      throw ApiError.unauthorized('Your session has expired. Please sign in again.');
    }
    throw ApiError.unauthorized('Invalid authentication token');
  }

  const user = await userRepository.findByIdWithAddresses(decoded.sub);
  if (!user) {
    throw ApiError.unauthorized('Account associated with this session no longer exists');
  }

  req.user = user;
  req.authToken = token;
  next();
});
