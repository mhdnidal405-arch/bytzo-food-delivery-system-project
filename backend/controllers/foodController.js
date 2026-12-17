import mongoose from 'mongoose'
import Category from '../models/Category.js'
import FoodItem from '../models/FoodItem.js'
import Restaurant from '../models/Restaurant.js'
import { deleteImageIfUnused } from '../services/cloudinaryService.js'
import { formatFoodItem } from '../utils/formatters.js'

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

async function resolveRestaurant(body) {
  if (body.shopId !== undefined && body.shopId !== '') {
    const byShopId = await Restaurant.findOne({ shopId: Number(body.shopId) })
    if (byShopId) return byShopId
  }
  if (body.restaurantId && mongoose.isValidObjectId(body.restaurantId)) {
    const byId = await Restaurant.findById(body.restaurantId)
    if (byId) return byId
  }
  const restName = String(body.restName || body.restaurant || '').trim()
  if (restName) {
    return Restaurant.findOne({ name: { $regex: new RegExp(`^${escapeRegex(restName)}$`, 'i') } })
  }
  return null
}

async function resolveCategory(body) {
  if (body.categoryId && mongoose.isValidObjectId(body.categoryId)) {
    const byId = await Category.findById(body.categoryId).lean()
    if (byId) return byId
  }
  const catName = String(body.category || body.categoryName || '').trim()
  if (!catName) return null
  return Category.findOne({ name: { $regex: new RegExp(`^${escapeRegex(catName)}$`, 'i') } }).lean()
}

async function generateNextItemId(shopId) {
  const existing = await FoodItem.find({ shopId }, { itemId: 1 }).lean()
  let maxSeq = 0
  for (const doc of existing) {
    const parts = String(doc.itemId || '').split('-')
    const num = parseInt(parts[parts.length - 1], 10)
    if (!Number.isNaN(num) && num > maxSeq) maxSeq = num
  }
  let candidate = `${shopId}-${maxSeq + 1}`
  // Ensure global uniqueness just in case
  while (await FoodItem.exists({ itemId: candidate })) {
    maxSeq += 1
    candidate = `${shopId}-${maxSeq + 1}`
  }
  return candidate
}

export async function listFoods(req, res, next) {
  try {
    const filter = {}
    if (req.query.category && req.query.category !== 'ALL' && req.query.category !== 'all') {
      filter.categoryName = String(req.query.category)
    }
    if (req.query.diet && ['veg', 'nonveg', 'unknown'].includes(req.query.diet)) {
      filter.diet = req.query.diet
    }
    if (req.query.shopId) {
      filter.shopId = Number(req.query.shopId)
    }
    if (req.query.restaurant) {
      const restVal = String(req.query.restaurant).trim()
      if (mongoose.isValidObjectId(restVal)) {
        filter.restaurant = restVal
      } else {
        filter.restName = restVal
      }
    }
    if (req.query.available === 'true') {
      filter.available = true
      filter.out = false
    } else if (req.query.available === 'false') {
      filter.$or = [{ available: false }, { out: true }]
    }
    if (req.query.maxPrice) {
      filter.priceMin = { $lte: Number(req.query.maxPrice) }
    }
    if (req.query.q) {
      const rx = new RegExp(escapeRegex(String(req.query.q).trim()), 'i')
      const searchOr = [{ name: rx }, { desc: rx }, { categoryName: rx }, { restName: rx }]
      if (filter.$or) {
        filter.$and = [{ $or: filter.$or }, { $or: searchOr }]
        delete filter.$or
      } else {
        filter.$or = searchOr
      }
    }

    const sort =
      req.query.sort === 'price_asc'
        ? { priceMin: 1 }
        : req.query.sort === 'price_desc'
        ? { priceMin: -1 }
        : { shopId: 1, name: 1 }
    const docs = await FoodItem.find(filter).sort(sort).lean()
    res.json({ success: true, foods: docs.map(formatFoodItem) })
  } catch (err) {
    next(err)
  }
}

export async function getFoodById(req, res, next) {
  try {
    const doc = await findFoodDoc(req.params.id)
    if (!doc) {
      return res.status(404).json({ success: false, message: 'Food item not found.' })
    }
    res.json({ success: true, food: formatFoodItem(doc) })
  } catch (err) {
    next(err)
  }
}

export async function createFood(req, res, next) {
  try {
    const restaurant = await resolveRestaurant(req.body)
    if (!restaurant) {
      return res.status(404).json({ success: false, message: 'Target restaurant not found.' })
    }

    const name = String(req.body.name || '').trim()
    const dup = await FoodItem.findOne({
      restaurant: restaurant._id,
      name: { $regex: new RegExp(`^${escapeRegex(name)}$`, 'i') },
    }).lean()
    if (dup) {
      return res.status(409).json({
        success: false,
        message: `"${name}" already exists in ${restaurant.name}.`,
      })
    }

    const categoryDoc = await resolveCategory(req.body)
    const categoryName = categoryDoc?.name || String(req.body.category || req.body.categoryName || 'Biryani').trim()

    const price = Number(req.body.price)
    const qty = req.body.qty !== undefined && req.body.qty !== '' ? Math.max(0, Math.floor(Number(req.body.qty))) : 20
    const available = req.body.available !== undefined ? Boolean(req.body.available) : qty > 0
    const out = !available || qty <= 0
    const itemId = await generateNextItemId(restaurant.shopId)

    const image = String(req.body.image || req.body.imageUrl || '').trim()
    const imagePublicId = image ? String(req.body.imagePublicId || req.body.publicId || '').trim() : ''

    const created = await FoodItem.create({
      itemId,
      name,
      desc: String(req.body.desc ?? restaurant.name).trim(),
      price,
      priceMin: price,
      priceMax: req.body.priceMax !== undefined && req.body.priceMax !== '' ? Number(req.body.priceMax) : price,
      isEstimate: Boolean(req.body.isEstimate),
      image,
      imagePublicId,
      category: categoryDoc?._id || null,
      categoryName,
      restaurant: restaurant._id,
      shopId: restaurant.shopId,
      restName: restaurant.name,
      diet: ['veg', 'nonveg', 'unknown'].includes(req.body.diet) ? req.body.diet : 'unknown',
      available,
      qty,
      out,
    })

    res.status(201).json({ success: true, food: formatFoodItem(created) })
  } catch (err) {
    next(err)
  }
}

export async function updateFood(req, res, next) {
  try {
    const doc = await findFoodDoc(req.params.id)
    if (!doc) {
      return res.status(404).json({ success: false, message: 'Food item not found.' })
    }

    const oldPublicId = doc.imagePublicId || ''

    // Optional restaurant reassignment
    if (
      req.body.shopId !== undefined ||
      req.body.restaurantId !== undefined ||
      req.body.restName !== undefined
    ) {
      const targetRest = await resolveRestaurant(req.body)
      if (!targetRest) {
        return res.status(404).json({ success: false, message: 'Target restaurant not found.' })
      }
      doc.restaurant = targetRest._id
      doc.shopId = targetRest.shopId
      doc.restName = targetRest.name
    }

    if (req.body.name !== undefined) {
      const nextName = String(req.body.name || '').trim()
      if (!nextName) {
        return res.status(400).json({ success: false, message: 'Food name cannot be empty.' })
      }
      const dup = await FoodItem.findOne({
        _id: { $ne: doc._id },
        restaurant: doc.restaurant,
        name: { $regex: new RegExp(`^${escapeRegex(nextName)}$`, 'i') },
      }).lean()
      if (dup) {
        return res.status(409).json({
          success: false,
          message: `"${nextName}" already exists in ${doc.restName}.`,
        })
      }
      doc.name = nextName
    }

    if (req.body.desc !== undefined) doc.desc = String(req.body.desc || '').trim()
    if (req.body.price !== undefined) {
      const p = Number(req.body.price)
      if (Number.isNaN(p) || p < 0) {
        return res.status(400).json({ success: false, message: 'Price must be 0 or greater.' })
      }
      doc.price = p
      doc.priceMin = p
      if (req.body.priceMax === undefined) doc.priceMax = p
    }
    if (req.body.priceMax !== undefined) doc.priceMax = Number(req.body.priceMax)
    if (req.body.isEstimate !== undefined) doc.isEstimate = Boolean(req.body.isEstimate)

    if (req.body.category !== undefined || req.body.categoryName !== undefined || req.body.categoryId !== undefined) {
      const catDoc = await resolveCategory(req.body)
      doc.categoryName = catDoc?.name || String(req.body.category || req.body.categoryName || '').trim()
      doc.category = catDoc?._id || null
    }

    if (req.body.diet !== undefined && ['veg', 'nonveg', 'unknown'].includes(req.body.diet)) {
      doc.diet = req.body.diet
    }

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

    if (req.body.qty !== undefined) {
      const nextQty = Math.max(0, Math.floor(Number(req.body.qty)))
      if (Number.isNaN(nextQty)) {
        return res.status(400).json({ success: false, message: 'Stock quantity must be a valid number.' })
      }
      doc.qty = nextQty
      if (req.body.available === undefined) {
        doc.available = nextQty > 0
      }
    }
    if (req.body.available !== undefined) {
      doc.available = Boolean(req.body.available)
    }
    doc.out = !doc.available || doc.qty <= 0

    await doc.save()

    // Delete previous Cloudinary image ONLY after DB update succeeds
    if (oldPublicId && oldPublicId !== doc.imagePublicId) {
      await deleteImageIfUnused(oldPublicId, {
        excludeModel: 'FoodItem',
        excludeId: doc._id,
      })
    }

    res.json({ success: true, food: formatFoodItem(doc) })
  } catch (err) {
    next(err)
  }
}

export async function toggleFoodAvailability(req, res, next) {
  try {
    const doc = await findFoodDoc(req.params.id)
    if (!doc) {
      return res.status(404).json({ success: false, message: 'Food item not found.' })
    }
    const nextAvail =
      req.body?.available !== undefined ? Boolean(req.body.available) : doc.available === false
    doc.available = nextAvail
    if (nextAvail && doc.qty <= 0) doc.qty = 10
    doc.out = !nextAvail || doc.qty <= 0
    await doc.save()
    res.json({ success: true, food: formatFoodItem(doc) })
  } catch (err) {
    next(err)
  }
}

export async function deleteFood(req, res, next) {
  try {
    const doc = await findFoodDoc(req.params.id)
    if (!doc) {
      return res.status(404).json({ success: false, message: 'Food item not found.' })
    }
    const oldPublicId = doc.imagePublicId || ''
    await doc.deleteOne()

    if (oldPublicId) {
      await deleteImageIfUnused(oldPublicId)
    }

    res.json({ success: true, message: `${doc.name} deleted` })
  } catch (err) {
    next(err)
  }
}

async function findFoodDoc(idParam) {
  const decoded = decodeURIComponent(String(idParam || ''))
  const byItemId = await FoodItem.findOne({ itemId: decoded })
  if (byItemId) return byItemId
  if (/^[0-9a-fA-F]{24}$/.test(decoded)) {
    return FoodItem.findById(decoded)
  }
  return null
}
