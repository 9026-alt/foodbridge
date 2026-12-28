import { env } from '../config/env.js';
import { VERIFICATION_STATUS } from '../config/constants.js';
import { userRepository } from '../repositories/user.repository.js';
import { ApiError } from '../utils/ApiError.js';
import { hashPassword, comparePassword } from '../utils/password.js';
import { signAuthToken } from '../utils/jwt.js';
import { sanitizeUser } from '../utils/response.js';

export const authService = {
  async register(payload) {
    const email = payload.email.toLowerCase();
    const existing = await userRepository.findByEmail(email);
    if (existing) {
      throw ApiError.conflict('An account with this email address already exists');
    }

    const passwordHash = await hashPassword(payload.password);

    const user = await userRepository.createWithAddressAndWelcome({
      userData: {
        name: payload.name,
        email,
        passwordHash,
        phone: payload.phone,
        role: payload.role,
        organizationName: payload.organizationName,
        organizationType: payload.organizationType,
        // Never allow self-verification; all new orgs start as PENDING.
        verificationStatus: VERIFICATION_STATUS.PENDING,
      },
      addressData: {
        address: payload.address,
        city: payload.city,
        latitude: payload.latitude,
        longitude: payload.longitude,
      },
      welcomeNotification: {
        title: 'Welcome to FoodBridge',
        message:
          'Your organization profile has been created and is currently pending verification. Once verified by an administrator, you will be able to access full redistribution features.',
      },
    });

    const token = signAuthToken(
      { sub: user.id, role: user.role },
      env.JWT_SECRET,
      env.JWT_EXPIRES_IN
    );

    return { user: sanitizeUser(user), token };
  },

  async login({ email, password }) {
    const normalizedEmail = email.toLowerCase();
    const user = await userRepository.findByEmail(normalizedEmail);
    if (!user) {
      throw ApiError.unauthorized('Invalid email or password');
    }

    const isMatch = await comparePassword(password, user.passwordHash);
    if (!isMatch) {
      throw ApiError.unauthorized('Invalid email or password');
    }

    const token = signAuthToken(
      { sub: user.id, role: user.role },
      env.JWT_SECRET,
      env.JWT_EXPIRES_IN
    );

    return { user: sanitizeUser(user), token };
  },

  async getCurrentUser(userId) {
    const user = await userRepository.findByIdWithAddresses(userId);
    if (!user) {
      throw ApiError.notFound('User account not found');
    }
    return sanitizeUser(user);
  },
};
