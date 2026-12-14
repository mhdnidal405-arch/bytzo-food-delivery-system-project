import { apiRequest } from './api'

export const ownerService = {
  async getDashboard() {
    return apiRequest('/owner/dashboard')
  },

  async getOrders() {
    const data = await apiRequest('/owner/orders')
    return data.orders || []
  },

  async getMenu() {
    const data = await apiRequest('/owner/menu')
    return data.menu || []
  },

  async getRequests() {
    const data = await apiRequest('/owner/requests')
    return data.stockRequests || []
  },

  async submitStockRequest(payload) {
    const data = await apiRequest('/owner/requests', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
    return data.stockRequest
  },

  async getPayouts() {
    return apiRequest('/owner/payouts')
  },

  async requestPayout() {
    return apiRequest('/owner/payouts', {
      method: 'POST',
    })
  },
}
