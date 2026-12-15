import { apiRequest } from './api'

export const categoryService = {
  async getAll() {
    const data = await apiRequest('/categories')
    return data.categories || []
  },

  async create(payload) {
    const data = await apiRequest('/categories', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
    return data.category
  },

  async update(id, payload) {
    const data = await apiRequest(`/categories/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    })
    return data.category
  },

  async remove(id) {
    return apiRequest(`/categories/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    })
  },
}
