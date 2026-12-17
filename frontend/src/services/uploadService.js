import { apiRequest } from './api'

export const uploadService = {
  async uploadImage(file) {
    const formData = new FormData()
    formData.append('image', file)
    return apiRequest('/upload', {
      method: 'POST',
      body: formData,
    })
  },
}
