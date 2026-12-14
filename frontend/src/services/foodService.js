import { apiRequest } from './api'

export const foodService = {
  async getAll(params = {}) {
    const qs = new URLSearchParams()
    if (params.category) qs.set('category', params.category)
    if (params.diet) qs.set('diet', params.diet)
    if (params.shopId) qs.set('shopId', String(params.shopId))
    if (params.maxPrice) qs.set('maxPrice', String(params.maxPrice))
    if (params.sort) qs.set('sort', params.sort)
    if (params.q) qs.set('q', params.q)
    const suffix = qs.toString() ? `?${qs.toString()}` : ''
    const data = await apiRequest(`/foods${suffix}`)
    return data.foods || []
  },

  async getById(id) {
    const data = await apiRequest(`/foods/${encodeURIComponent(id)}`)
    return data.food
  },

  async create(payload) {
    const data = await apiRequest('/foods', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
    return data.food
  },

  async update(id, payload) {
    const data = await apiRequest(`/foods/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    })
    return data.food
  },

  async toggleAvailability(id) {
    const data = await apiRequest(`/foods/${encodeURIComponent(id)}/availability`, {
      method: 'PATCH',
    })
    return data.food
  },

  async remove(id) {
    return apiRequest(`/foods/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    })
  },
}
