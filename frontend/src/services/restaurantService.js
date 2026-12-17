import { apiRequest } from './api'

export const restaurantService = {
  async getAll(params = {}) {
    const qs = new URLSearchParams()
    if (params.q) qs.set('q', params.q)
    if (params.open !== undefined) qs.set('open', String(params.open))
    if (params.group) qs.set('group', params.group)
    if (params.approved !== undefined) qs.set('approved', String(params.approved))
    const suffix = qs.toString() ? `?${qs.toString()}` : ''
    const data = await apiRequest(`/restaurants${suffix}`)
    return data.restaurants || []
  },

  async getById(id) {
    const data = await apiRequest(`/restaurants/${encodeURIComponent(id)}`)
    return data.restaurant
  },

  async create(payload) {
    const data = await apiRequest('/restaurants', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
    return data.restaurant
  },

  async update(id, payload) {
    const data = await apiRequest(`/restaurants/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    })
    return data.restaurant
  },

  async toggleOpen(id) {
    const data = await apiRequest(`/restaurants/${encodeURIComponent(id)}/toggle-open`, {
      method: 'PATCH',
    })
    return data.restaurant
  },

  async remove(id) {
    return apiRequest(`/restaurants/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    })
  },
}
