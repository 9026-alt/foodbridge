import { api } from './api';

export const donationService = {
  async list(params = {}) {
    const { data } = await api.get('/donations', { params });
    return {
      donations: data.data.donations,
      meta: data.meta,
    };
  },

  async getById(id) {
    const { data } = await api.get(`/donations/${id}`);
    return data.data.donation;
  },

  async create(payload, imageFile = null) {
    if (imageFile) {
      const formData = new FormData();
      Object.entries(payload).forEach(([key, val]) => {
        if (val !== undefined && val !== null && val !== '') {
          formData.append(key, String(val));
        }
      });
      formData.append('image', imageFile);
      const { data } = await api.post('/donations', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      return data.data.donation;
    }
    const { data } = await api.post('/donations', payload);
    return data.data.donation;
  },

  async update(id, payload, imageFile = null) {
    if (imageFile) {
      const formData = new FormData();
      Object.entries(payload).forEach(([key, val]) => {
        if (val !== undefined && val !== null && val !== '') {
          formData.append(key, String(val));
        }
      });
      formData.append('image', imageFile);
      const { data } = await api.put(`/donations/${id}`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      return data.data.donation;
    }
    const { data } = await api.put(`/donations/${id}`, payload);
    return data.data.donation;
  },

  async cancel(id) {
    const { data } = await api.delete(`/donations/${id}`);
    return data.data.donation;
  },

  async discoverNearby(params = {}) {
    const { data } = await api.get('/donations/nearby', { params });
    return {
      donations: data.data.donations,
      meta: data.meta,
    };
  },
};
