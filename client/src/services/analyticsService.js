import { api } from './api';

export const analyticsService = {
  async getDonor() {
    const { data } = await api.get('/analytics/donor');
    return data.data.analytics;
  },

  async getReceiver() {
    const { data } = await api.get('/analytics/receiver');
    return data.data.analytics;
  },

  async getAdmin() {
    const { data } = await api.get('/analytics/admin');
    return data.data.analytics;
  },

  async getImpact() {
    const { data } = await api.get('/analytics/impact');
    return data.data.impact;
  },
};
