import path from 'path'
import cloudinary from '../config/cloudinary.js'
import { AppError } from '../middleware/errorHandler.js'
import Category from '../models/Category.js'
import FoodItem from '../models/FoodItem.js'
import Restaurant from '../models/Restaurant.js'
import StockRequest from '../models/StockRequest.js'

export const CLOUDINARY_FOLDERS = {
  restaurants: 'bytzo/restaurants',
  foods: 'bytzo/foods',
  categories: 'bytzo/categories',
}

export const ALLOWED_IMAGE_MIMES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
])

export const ALLOWED_IMAGE_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp'])

export const MAX_IMAGE_FILE_SIZE = 5 * 1024 * 1024 // 5 MB

export function isCloudinaryConfigured() {
  return Boolean(
    process.env.CLOUDINARY_CLOUD_NAME &&
      process.env.CLOUDINARY_API_KEY &&
      process.env.CLOUDINARY_API_SECRET
  )
}

export function resolveCloudinaryFolder(folderType = 'foods') {
  const key = String(folderType || 'foods').trim().toLowerCase()
  if (key === 'restaurant' || key === 'restaurants') return CLOUDINARY_FOLDERS.restaurants
  if (key === 'category' || key === 'categories') return CLOUDINARY_FOLDERS.categories
  return CLOUDINARY_FOLDERS.foods
}

export function validateImageFileMeta(file) {
  if (!file) {
    return 'Please select an image file.'
  }
  const mime = String(file.mimetype || '').toLowerCase()
  const ext = path.extname(String(file.originalname || '')).toLowerCase()
  if (!ALLOWED_IMAGE_MIMES.has(mime)) {
    return 'Invalid file format. Only JPG, JPEG, PNG, and WEBP images are allowed.'
  }
  if (ext && !ALLOWED_IMAGE_EXTENSIONS.has(ext)) {
    return 'Invalid file extension. Only .jpg, .jpeg, .png, and .webp files are allowed.'
  }
  if (file.size > MAX_IMAGE_FILE_SIZE) {
    return 'Image file size exceeds the 5 MB limit.'
  }
  return null
}

/**
 * Upload an image buffer to Cloudinary into the designated Bytzo folder.
 */
export async function uploadImageBuffer(buffer, { folderType = 'foods', mimetype = '' } = {}) {
  if (!buffer || !Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw new AppError('Please provide a valid image file.', 400)
  }
  if (mimetype && !ALLOWED_IMAGE_MIMES.has(String(mimetype).toLowerCase())) {
    throw new AppError('Only JPG, JPEG, PNG, and WEBP images are allowed.', 400)
  }
  if (!isCloudinaryConfigured()) {
    throw new AppError(
      'Cloudinary is not configured on the server. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET.',
      500
    )
  }

  const folder = resolveCloudinaryFolder(folderType)

  try {
    const result = await new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          folder,
          resource_type: 'image',
          allowed_formats: ['jpg', 'jpeg', 'png', 'webp'],
        },
        (error, uploaded) => {
          if (error) return reject(error)
          resolve(uploaded)
        }
      )
      stream.end(buffer)
    })

    if (!result?.secure_url || !result?.public_id) {
      throw new AppError('Cloudinary did not return an image URL and public_id.', 502)
    }

    return {
      imageUrl: result.secure_url,
      publicId: result.public_id,
      folder,
    }
  } catch (err) {
    if (err instanceof AppError) throw err
    throw new AppError(err?.message || 'Cloudinary image upload failed.', 502)
  }
}

/**
 * Check whether any catalog entity still references a Cloudinary public_id.
 */
export async function isImagePublicIdInUse(publicId, { excludeModel = null, excludeId = null } = {}) {
  const pid = String(publicId || '').trim()
  if (!pid) return false

  const buildFilter = (modelName) => {
    const filter = { imagePublicId: pid }
    if (excludeModel === modelName && excludeId) {
      filter._id = { $ne: excludeId }
    }
    return filter
  }

  const [restCount, foodCount, catCount, reqCount] = await Promise.all([
    Restaurant.countDocuments(buildFilter('Restaurant')),
    FoodItem.countDocuments(buildFilter('FoodItem')),
    Category.countDocuments(buildFilter('Category')),
    StockRequest.countDocuments({ ...buildFilter('StockRequest'), st: 'pending' }),
  ])

  return restCount + foodCount + catCount + reqCount > 0
}

/**
 * Delete a Cloudinary image only if no other MongoDB record references its public_id.
 * Never throws on cleanup failure after a DB write unless throwOnError is true.
 */
export async function deleteImageIfUnused(
  publicId,
  { excludeModel = null, excludeId = null, throwOnError = false } = {}
) {
  const pid = String(publicId || '').trim()
  if (!pid) {
    return { deleted: false, reason: 'no_public_id' }
  }

  const shared = await isImagePublicIdInUse(pid, { excludeModel, excludeId })
  if (shared) {
    return { deleted: false, reason: 'shared' }
  }

  if (!isCloudinaryConfigured()) {
    return { deleted: false, reason: 'not_configured' }
  }

  try {
    const res = await cloudinary.uploader.destroy(pid, { resource_type: 'image' })
    return {
      deleted: res?.result === 'ok',
      result: res?.result || 'unknown',
    }
  } catch (err) {
    if (throwOnError) {
      throw new AppError(err?.message || 'Cloudinary image deletion failed.', 502)
    }
    if (process.env.NODE_ENV !== 'test') {
      console.warn(`[Cloudinary] Failed to delete "${pid}":`, err?.message || err)
    }
    return { deleted: false, reason: 'error', error: err?.message || 'Delete failed' }
  }
}
