import { api } from './api';

export const reportService = {
  async create(payload) {
    const { data } = await api.post('/reports', payload);
    return data.data.report;
  },

  async listMine(params = {}) {
    const { data } = await api.get('/reports/my', { params });
    return { reports: data.data.reports, meta: data.meta };
  },

  async listAll(params = {}) {
    const { data } = await api.get('/reports', { params });
    return { reports: data.data.reports, meta: data.meta };
  },

  async resolve(id, payload) {
    const { data } = await api.patch(`/reports/${id}/resolve`, payload);
    return data.data.report;
  },
};
