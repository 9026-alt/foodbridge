import { env } from '../config/env.js';
import { AUTH_COOKIE_NAME } from '../config/constants.js';
import { authService } from '../services/auth.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/response.js';

function getCookieOptions() {
  return {
    httpOnly: true,
    secure: env.COOKIE_SECURE,
    sameSite: 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/',
  };
}

export const authController = {
  register: asyncHandler(async (req, res) => {
    const { user, token } = await authService.register(req.body);
    res.cookie(AUTH_COOKIE_NAME, token, getCookieOptions());
    return sendSuccess(res, {
      statusCode: 201,
      message: 'Account created successfully. Pending administrator verification.',
      data: { user, token },
    });
  }),

  login: asyncHandler(async (req, res) => {
    const { user, token } = await authService.login(req.body);
    res.cookie(AUTH_COOKIE_NAME, token, getCookieOptions());
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Signed in successfully',
      data: { user, token },
    });
  }),

  logout: asyncHandler(async (_req, res) => {
    res.clearCookie(AUTH_COOKIE_NAME, {
      httpOnly: true,
      secure: env.COOKIE_SECURE,
      sameSite: 'lax',
      path: '/',
    });
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Signed out successfully',
    });
  }),

  me: asyncHandler(async (req, res) => {
    const user = await authService.getCurrentUser(req.user.id);
    return sendSuccess(res, {
      data: { user },
    });
  }),
};
