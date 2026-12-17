import express from 'express'
import multer from 'multer'
import path from 'path'
import { requireAdmin, requireAdminOrOwner } from '../middleware/auth.js'
import {
  ALLOWED_IMAGE_EXTENSIONS,
  ALLOWED_IMAGE_MIMES,
  deleteImageIfUnused,
  MAX_IMAGE_FILE_SIZE,
  uploadImageBuffer,
} from '../services/cloudinaryService.js'

const router = express.Router()

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_IMAGE_FILE_SIZE },
  fileFilter: (req, file, cb) => {
    const mime = String(file.mimetype || '').toLowerCase()
    const ext = path.extname(String(file.originalname || '')).toLowerCase()
    if (!ALLOWED_IMAGE_MIMES.has(mime) || (ext && !ALLOWED_IMAGE_EXTENSIONS.has(ext))) {
      const err = new Error('Only JPG, JPEG, PNG, and WEBP image files are allowed.')
      err.statusCode = 400
      return cb(err)
    }
    cb(null, true)
  },
})

function handleSingleUpload(req, res, next) {
  upload.single('image')(req, res, (err) => {
    if (!err) return next()
    if (err instanceof multer.MulterError) {
      const msg =
        err.code === 'LIMIT_FILE_SIZE'
          ? 'Image file size must be 5 MB or less.'
          : err.message || 'Invalid upload payload.'
      return res.status(400).json({ success: false, message: msg })
    }
    return res.status(err.statusCode || 400).json({
      success: false,
      message: err.message || 'Invalid image file.',
    })
  })
}

router.post('/', requireAdminOrOwner, handleSingleUpload, async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'Please select an image file.',
      })
    }

    const folderType = req.query.folder || req.body?.folder || 'foods'
    const uploaded = await uploadImageBuffer(req.file.buffer, {
      folderType,
      mimetype: req.file.mimetype,
      originalname: req.file.originalname,
    })

    res.status(200).json({
      success: true,
      message: 'Image uploaded successfully',
      imageUrl: uploaded.imageUrl,
      publicId: uploaded.publicId,
      folder: uploaded.folder,
    })
  } catch (err) {
    next(err)
  }
})

router.delete('/', requireAdmin, async (req, res, next) => {
  try {
    const publicId = String(req.body?.publicId || req.query?.publicId || '').trim()
    if (!publicId) {
      return res.status(400).json({
        success: false,
        message: 'Cloudinary publicId is required.',
      })
    }

    const result = await deleteImageIfUnused(publicId, { throwOnError: true })
    if (result.reason === 'shared') {
      return res.status(409).json({
        success: false,
        message: 'Cannot delete image because it is still referenced by another record.',
      })
    }

    res.json({
      success: true,
      deleted: result.deleted,
      result: result.result || result.reason,
    })
  } catch (err) {
    next(err)
  }
})

export default router
