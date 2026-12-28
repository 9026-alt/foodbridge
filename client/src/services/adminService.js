import { api } from './api';

export const adminService = {
  async getStats() {
    const { data } = await api.get('/admin/stats');
    return data.data.stats;
  },

  async listUsers(params = {}) {
    const { data } = await api.get('/admin/users', { params });
    return {
      users: data.data.users,
      meta: data.meta,
    };
  },

  async getOrganization(id) {
    const { data } = await api.get(`/admin/users/${id}`);
    return data.data.user;
  },

  async updateVerification(id, payload) {
    const { data } = await api.patch(`/admin/users/${id}/verification`, payload);
    return data.data.user;
  },

  async listDonations(params = {}) {
    const { data } = await api.get('/admin/donations', { params });
    return { donations: data.data.donations, meta: data.meta };
  },

  async listReservations(params = {}) {
    const { data } = await api.get('/admin/reservations', { params });
    return { reservations: data.data.reservations, meta: data.meta };
  },

  async listPickups(params = {}) {
    const { data } = await api.get('/admin/pickups', { params });
    return { pickups: data.data.pickups, meta: data.meta };
  },

  async listAuditLogs(params = {}) {
    const { data } = await api.get('/admin/audit-logs', { params });
    return { auditLogs: data.data.auditLogs, meta: data.meta };
  },
};
