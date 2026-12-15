import { apiRequest } from './api'

export const authService = {
  async getMe() {
    try {
      const data = await apiRequest('/auth/me')
      return data?.user || null
    } catch (err) {
      if (err.status === 401) return null
      throw err
    }
  },

  async login(role, identifier, password) {
    return apiRequest('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ role, identifier, password }),
    })
  },

  async registerCustomer(payload) {
    return apiRequest('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
  },

  async checkCustomerExists(email, phone) {
    return apiRequest('/auth/check-customer', {
      method: 'POST',
      body: JSON.stringify({ email, phone }),
    })
  },

  async logout() {
    return apiRequest('/auth/logout', { method: 'POST' })
  },
}
