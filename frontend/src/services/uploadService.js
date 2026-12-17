import { apiRequest } from './api'

export const uploadService = {
  async uploadImage(file, folder = 'foods') {
    const formData = new FormData()
    formData.append('image', file)
    return apiRequest(`/upload?folder=${encodeURIComponent(folder)}`, {
      method: 'POST',
      body: formData,
    })
  },

  async deleteImage(publicId) {
    if (!publicId) return { success: true, deleted: false }
    return apiRequest(`/upload?publicId=${encodeURIComponent(publicId)}`, {
      method: 'DELETE',
    })
  },
}
