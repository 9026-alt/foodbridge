import { notificationService } from '../services/notification.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/response.js';

export const notificationController = {
  list: asyncHandler(async (req, res) => {
    const result = await notificationService.listForUser(req.user.id, req.query);
    return sendSuccess(res, {
      data: {
        notifications: result.items,
        unreadCount: result.unreadCount,
      },
      meta: {
        total: result.total,
        page: result.page,
        limit: result.limit,
        totalPages: result.totalPages,
      },
    });
  }),

  markRead: asyncHandler(async (req, res) => {
    const notification = await notificationService.markAsRead(req.user.id, req.params.id);
    return sendSuccess(res, {
      message: 'Notification marked as read',
      data: { notification },
    });
  }),

  markAllRead: asyncHandler(async (req, res) => {
    const result = await notificationService.markAllAsRead(req.user.id);
    return sendSuccess(res, {
      message: 'All notifications marked as read',
      data: result,
    });
  }),
};
