import { apiRequest } from './api'

export const adminService = {
  async getDashboard() {
    return apiRequest('/admin/dashboard')
  },

  async getOrders(params = {}) {
    const qs = new URLSearchParams()
    if (params.status) qs.set('status', params.status)
    if (params.q) qs.set('q', params.q)
    const suffix = qs.toString() ? `?${qs.toString()}` : ''
    const data = await apiRequest(`/admin/orders${suffix}`)
    return data.orders || []
  },

  async simulateTestOrder() {
    const data = await apiRequest('/admin/orders/simulate', {
      method: 'POST',
    })
    return data.order
  },

  async assignRider(orderId, riderId) {
    return apiRequest(`/admin/orders/${encodeURIComponent(orderId)}/assign-rider`, {
      method: 'PATCH',
      body: JSON.stringify({ riderId }),
    })
  },

  async getCustomers() {
    const data = await apiRequest('/admin/customers')
    return data.customers || []
  },

  async addRider(name, phone) {
    const data = await apiRequest('/admin/riders', {
      method: 'POST',
      body: JSON.stringify({ name, phone }),
    })
    return data.rider
  },

  async toggleRiderOnline(riderId, online) {
    const data = await apiRequest(`/admin/riders/${encodeURIComponent(riderId)}/online`, {
      method: 'PATCH',
      body: JSON.stringify({ online }),
    })
    return data.rider
  },

  async completeRiderDelivery(riderId) {
    return apiRequest(`/admin/riders/${encodeURIComponent(riderId)}/complete`, {
      method: 'PATCH',
    })
  },

  async deleteRider(riderId) {
    return apiRequest(`/admin/riders/${encodeURIComponent(riderId)}`, {
      method: 'DELETE',
    })
  },

  async togglePaymentMethod(methodId) {
    const data = await apiRequest(`/admin/payments/methods/${encodeURIComponent(methodId)}/toggle`, {
      method: 'PATCH',
    })
    return data.method
  },

  async updateSettings(payload) {
    return apiRequest('/admin/settings', {
      method: 'PUT',
      body: JSON.stringify(payload),
    })
  },

  async issueRefund(orderId, reason) {
    return apiRequest(`/admin/orders/${encodeURIComponent(orderId)}/refund`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    })
  },

  async resolveStockRequest(requestId, decision) {
    return apiRequest(`/admin/requests/${encodeURIComponent(requestId)}`, {
      method: 'PATCH',
      body: JSON.stringify({ decision }),
    })
  },

  async markPayoutPaid(payoutId) {
    const data = await apiRequest(`/admin/payouts/${encodeURIComponent(payoutId)}`, {
      method: 'PATCH',
    })
    return data.payout
  },
}
