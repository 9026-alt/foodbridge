import { notificationRepository } from '../repositories/notification.repository.js';
import { ApiError } from '../utils/ApiError.js';

export const notificationService = {
  async listForUser(userId, query) {
    return notificationRepository.findByUserPaginated(userId, query);
  },

  async markAsRead(userId, notificationId) {
    const notification = await notificationRepository.findByIdAndUser(notificationId, userId);
    if (!notification) {
      throw ApiError.notFound('Notification not found');
    }
    if (notification.isRead) return notification;
    return notificationRepository.markAsRead(notificationId);
  },

  async markAllAsRead(userId) {
    const result = await notificationRepository.markAllAsRead(userId);
    return { updatedCount: result.count };
  },
};
