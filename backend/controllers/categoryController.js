import Category from '../models/Category.js'
import FoodItem from '../models/FoodItem.js'
import StockRequest from '../models/StockRequest.js'
import { deleteImageIfUnused } from '../services/cloudinaryService.js'
import { formatCategory } from '../utils/formatters.js'

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

export async function listCategories(req, res, next) {
  try {
    const filter = {}
    if (req.query.q) {
      const rx = new RegExp(escapeRegex(String(req.query.q).trim()), 'i')
      filter.$or = [{ name: rx }, { description: rx }]
    }
    const docs = await Category.find(filter).sort({ createdAt: 1, name: 1 }).lean()
    res.json({ success: true, categories: docs.map(formatCategory) })
  } catch (err) {
    next(err)
  }
}

export async function createCategory(req, res, next) {
  try {
    const name = String(req.body.name || '').trim()
    const emoji = String(req.body.emoji || '🍴').trim() || '🍴'
    const image = String(req.body.image || req.body.imageUrl || '').trim()
    const imagePublicId = image ? String(req.body.imagePublicId || req.body.publicId || '').trim() : ''
    const description = String(req.body.description || '').trim()

    const exists = await Category.findOne({
      name: { $regex: new RegExp(`^${escapeRegex(name)}$`, 'i') },
    }).lean()
    if (exists) {
      return res.status(409).json({ success: false, message: 'Category already exists' })
    }

    const created = await Category.create({ name, emoji, image, imagePublicId, description })
    res.status(201).json({ success: true, category: formatCategory(created) })
  } catch (err) {
    next(err)
  }
}

export async function updateCategory(req, res, next) {
  try {
    const doc = await findCategory(req.params.id)
    if (!doc) {
      return res.status(404).json({ success: false, message: 'Category not found' })
    }

    const oldName = doc.name
    const oldPublicId = doc.imagePublicId || ''

    if (req.body.name !== undefined) {
      const nextName = String(req.body.name || '').trim()
      if (!nextName) {
        return res.status(400).json({ success: false, message: 'Category name cannot be empty.' })
      }
      const dup = await Category.findOne({
        _id: { $ne: doc._id },
        name: { $regex: new RegExp(`^${escapeRegex(nextName)}$`, 'i') },
      }).lean()
      if (dup) {
        return res.status(409).json({ success: false, message: 'Another category already uses this name.' })
      }
      doc.name = nextName
    }

    if (req.body.emoji !== undefined) doc.emoji = String(req.body.emoji || '🍴').trim() || '🍴'
    if (req.body.description !== undefined) doc.description = String(req.body.description || '').trim()

    if (req.body.image !== undefined || req.body.imageUrl !== undefined) {
      const nextImg = String(req.body.image ?? req.body.imageUrl ?? '').trim()
      doc.image = nextImg
      if (!nextImg) {
        doc.imagePublicId = ''
      } else if (req.body.imagePublicId !== undefined || req.body.publicId !== undefined) {
        doc.imagePublicId = String(req.body.imagePublicId ?? req.body.publicId ?? '').trim()
      }
    } else if (req.body.imagePublicId !== undefined || req.body.publicId !== undefined) {
      doc.imagePublicId = String(req.body.imagePublicId ?? req.body.publicId ?? '').trim()
    }

    await doc.save()

    // Keep FoodItem category references and categoryName synchronized on rename
    if (doc.name !== oldName) {
      await Promise.all([
        FoodItem.updateMany(
          { $or: [{ category: doc._id }, { categoryName: oldName }] },
          { $set: { category: doc._id, categoryName: doc.name } }
        ),
        StockRequest.updateMany(
          { category: oldName, st: 'pending' },
          { $set: { category: doc.name } }
        ),
      ])
    }

    // Delete previous Cloudinary image ONLY after DB update succeeds
    if (oldPublicId && oldPublicId !== doc.imagePublicId) {
      await deleteImageIfUnused(oldPublicId, {
        excludeModel: 'Category',
        excludeId: doc._id,
      })
    }

    res.json({ success: true, category: formatCategory(doc) })
  } catch (err) {
    next(err)
  }
}

export async function deleteCategory(req, res, next) {
  try {
    const doc = await findCategory(req.params.id)
    if (!doc) {
      return res.status(404).json({ success: false, message: 'Category not found' })
    }

    const inUseCount = await FoodItem.countDocuments({
      $or: [
        { category: doc._id },
        { categoryName: { $regex: new RegExp(`^${escapeRegex(doc.name)}$`, 'i') } },
      ],
    })
    if (inUseCount > 0) {
      return res.status(409).json({
        success: false,
        message: `Cannot delete category "${doc.name}" because ${inUseCount} food item(s) still use it. Reassign or delete those items first.`,
      })
    }

    const oldPublicId = doc.imagePublicId || ''
    await doc.deleteOne()

    if (oldPublicId) {
      await deleteImageIfUnused(oldPublicId)
    }

    res.json({ success: true, message: `Category "${doc.name}" removed` })
  } catch (err) {
    next(err)
  }
}

async function findCategory(idParam) {
  if (/^[0-9a-fA-F]{24}$/.test(String(idParam))) {
    const byId = await Category.findById(idParam)
    if (byId) return byId
  }
  const decoded = decodeURIComponent(String(idParam))
  return Category.findOne({ name: { $regex: new RegExp(`^${escapeRegex(decoded)}$`, 'i') } })
}
