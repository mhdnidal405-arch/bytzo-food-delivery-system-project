import Category from '../models/Category.js'
import { formatCategory } from '../utils/formatters.js'

export async function listCategories(req, res, next) {
  try {
    const docs = await Category.find().sort({ createdAt: 1, name: 1 }).lean()
    res.json({ success: true, categories: docs.map(formatCategory) })
  } catch (err) {
    next(err)
  }
}

export async function createCategory(req, res, next) {
  try {
    const name = String(req.body.name || '').trim()
    const emoji = String(req.body.emoji || '🍴').trim() || '🍴'
    const image = String(req.body.image || req.body.imageUrl || '')
    const description = String(req.body.description || '').trim()

    const exists = await Category.findOne({
      name: { $regex: new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') },
    }).lean()
    if (exists) {
      return res.status(409).json({ success: false, message: 'Category already exists' })
    }

    const created = await Category.create({ name, emoji, image, description })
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
    if (req.body.name !== undefined) doc.name = String(req.body.name).trim()
    if (req.body.emoji !== undefined) doc.emoji = String(req.body.emoji).trim()
    if (req.body.image !== undefined || req.body.imageUrl !== undefined) {
      doc.image = String(req.body.image ?? req.body.imageUrl ?? '')
    }
    if (req.body.description !== undefined) doc.description = String(req.body.description).trim()
    await doc.save()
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
    await doc.deleteOne()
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
  return Category.findOne({ name: decodeURIComponent(String(idParam)) })
}
