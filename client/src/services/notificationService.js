import { api } from './api';

export const notificationService = {
  async list(params = {}) {
    const { data } = await api.get('/notifications', { params });
    return {
      notifications: data.data.notifications,
      unreadCount: data.data.unreadCount,
      meta: data.meta,
    };
  },

  async markRead(id) {
    const { data } = await api.patch(`/notifications/${id}/read`);
    return data.data.notification;
  },

  async markAllRead() {
    const { data } = await api.patch('/notifications/read-all');
    return data.data;
  },
};
