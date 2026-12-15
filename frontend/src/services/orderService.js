import { apiRequest } from './api'

export const orderService = {
  async getPaymentConfig() {
    return apiRequest('/payments/config')
  },

  async placeOrder(payload) {
    const data = await apiRequest('/orders', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
    return data.order
  },

  async getMyOrders() {
    const data = await apiRequest('/orders/my')
    return data.orders || []
  },

  async getTrackedOrders() {
    return apiRequest('/orders/tracked')
  },

  async getById(id) {
    return apiRequest(`/orders/${encodeURIComponent(id)}`)
  },

  async updateStatus(id, status) {
    const data = await apiRequest(`/orders/${encodeURIComponent(id)}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    })
    return data.order
  },

  async cancelOrder(id, reason, note) {
    const data = await apiRequest(`/orders/${encodeURIComponent(id)}/cancel`, {
      method: 'PATCH',
      body: JSON.stringify({ reason, note }),
    })
    return data.order
  },
}
