import { DONOR_ORG_TYPES, RECEIVER_ORG_TYPES } from '../config/constants.js';
import { userRepository } from '../repositories/user.repository.js';
import { donationRepository } from '../repositories/donation.repository.js';
import { notificationRepository } from '../repositories/notification.repository.js';
import { ApiError } from '../utils/ApiError.js';
import { comparePassword, hashPassword } from '../utils/password.js';
import { sanitizeUser } from '../utils/response.js';

export const userService = {
  async getProfile(userId) {
    const user = await userRepository.findByIdWithAddresses(userId);
    if (!user) throw ApiError.notFound('User not found');
    return sanitizeUser(user);
  },

  async updateProfile(user, payload) {
    if (payload.organizationType) {
      if (user.role === 'DONOR' && !DONOR_ORG_TYPES.includes(payload.organizationType)) {
        throw ApiError.badRequest(
          `Donor organization type must be one of: ${DONOR_ORG_TYPES.join(', ')}`
        );
      }
      if (user.role === 'RECEIVER' && !RECEIVER_ORG_TYPES.includes(payload.organizationType)) {
        throw ApiError.badRequest(
          `Receiver organization type must be one of: ${RECEIVER_ORG_TYPES.join(', ')}`
        );
      }
    }

    const userData = {};
    if (payload.name !== undefined) userData.name = payload.name;
    if (payload.phone !== undefined) userData.phone = payload.phone;
    if (payload.organizationName !== undefined) userData.organizationName = payload.organizationName;
    if (payload.organizationType !== undefined) userData.organizationType = payload.organizationType;

    const addressData = {};
    if (payload.address !== undefined) addressData.address = payload.address;
    if (payload.city !== undefined) addressData.city = payload.city;
    if (payload.latitude !== undefined) addressData.latitude = payload.latitude;
    if (payload.longitude !== undefined) addressData.longitude = payload.longitude;

    const updated = await userRepository.updateProfileWithAddress(user.id, userData, addressData);
    return sanitizeUser(updated);
  },

  async changePassword(userId, { currentPassword, newPassword }) {
    const user = await userRepository.findByIdWithAddresses(userId);
    if (!user) throw ApiError.notFound('User not found');

    const matches = await comparePassword(currentPassword, user.passwordHash);
    if (!matches) {
      throw ApiError.badRequest('Current password is incorrect');
    }

    if (currentPassword === newPassword) {
      throw ApiError.badRequest('New password must be different from your current password');
    }

    const passwordHash = await hashPassword(newPassword);
    await userRepository.updatePasswordHash(userId, passwordHash);
  },

  async getDashboardSummary(user) {
    const [unreadNotifications, donorDonationsCount, availableDonationsCount] = await Promise.all([
      notificationRepository
        .findByUserPaginated(user.id, { unreadOnly: true, page: 1, limit: 1 })
        .then((r) => r.unreadCount),
      user.role === 'DONOR' ? donationRepository.countByDonor(user.id) : Promise.resolve(0),
      user.role === 'RECEIVER' ? donationRepository.countAvailable() : Promise.resolve(0),
    ]);

    return {
      role: user.role,
      verificationStatus: user.verificationStatus,
      unreadNotifications,
      donorDonationsCount,
      availableDonationsCount,
      phaseStatus: 'PRODUCTION_READY',
    };
  },

  async uploadVerificationDocument(userId, uploadedFile) {
    if (!uploadedFile) {
      throw ApiError.badRequest('Please attach a PDF, JPEG, PNG, or WebP document');
    }
    const updated = await userRepository.updateVerificationDocument(userId, {
      url: `/uploads/verifications/${uploadedFile.filename}`,
      name: uploadedFile.originalname,
    });
    return sanitizeUser(updated);
  },
};
