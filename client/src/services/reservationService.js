import { api } from './api';

export const reservationService = {
  async create(payload) {
    const { data } = await api.post('/reservations', payload);
    return data.data;
  },

  async listMine(params = {}) {
    const { data } = await api.get('/reservations/my', { params });
    return {
      reservations: data.data.reservations,
      meta: data.meta,
    };
  },

  async listIncoming(params = {}) {
    const { data } = await api.get('/reservations/incoming', { params });
    return {
      reservations: data.data.reservations,
      meta: data.meta,
    };
  },

  async updateStatus(id, payload) {
    const { data } = await api.patch(`/reservations/${id}/status`, payload);
    return data.data;
  },

  async cancel(id, payload = {}) {
    const { data } = await api.patch(`/reservations/${id}/cancel`, payload);
    return data.data;
  },
};
