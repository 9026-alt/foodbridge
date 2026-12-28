import { api } from './api';

export const userService = {
  async getProfile() {
    const { data } = await api.get('/users/profile');
    return data.data.user;
  },

  async updateProfile(payload) {
    const { data } = await api.patch('/users/profile', payload);
    return data.data.user;
  },

  async changePassword(payload) {
    const { data } = await api.post('/users/change-password', payload);
    return data;
  },

  async getDashboardSummary() {
    const { data } = await api.get('/users/dashboard-summary');
    return data.data.summary;
  },

  async uploadVerificationDocument(file) {
    const formData = new FormData();
    formData.append('document', file);
    const { data } = await api.post('/users/verification-document', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return data.data.user;
  },
};
