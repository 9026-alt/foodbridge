import { api } from './api';

export const pickupService = {
  async schedule(payload) {
    const { data } = await api.post('/pickups', payload);
    return data.data;
  },

  async listMine(params = {}) {
    const { data } = await api.get('/pickups/my', { params });
    return {
      pickups: data.data.pickups,
      meta: data.meta,
    };
  },

  async verify(id, payload) {
    const { data } = await api.patch(`/pickups/${id}/verify`, payload);
    return data.data;
  },

  async updateStatus(id, payload) {
    const { data } = await api.patch(`/pickups/${id}/status`, payload);
    return data.data;
  },
};
