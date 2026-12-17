import Category from '../models/Category.js'
import FoodItem from '../models/FoodItem.js'
import Restaurant from '../models/Restaurant.js'
import { formatFoodItem } from '../utils/formatters.js'

export async function listFoods(req, res, next) {
  try {
    const filter = {}
    if (req.query.category && req.query.category !== 'ALL') {
      filter.categoryName = String(req.query.category)
    }
    if (req.query.diet && ['veg', 'nonveg'].includes(req.query.diet)) {
      filter.diet = req.query.diet
    }
    if (req.query.shopId) {
      filter.shopId = Number(req.query.shopId)
    }
    if (req.query.maxPrice) {
      filter.priceMin = { $lte: Number(req.query.maxPrice) }
    }
    if (req.query.q) {
      const rx = new RegExp(
        String(req.query.q).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
        'i'
      )
      filter.$or = [{ name: rx }, { categoryName: rx }, { restName: rx }]
    }

    const sort = req.query.sort === 'price_asc' ? { priceMin: 1 } : { shopId: 1, name: 1 }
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
    const restName = String(req.body.restName || '').trim()
    const restaurant = req.body.shopId
      ? await Restaurant.findOne({ shopId: Number(req.body.shopId) })
      : await Restaurant.findOne({ name: restName })

    if (!restaurant) {
      return res.status(404).json({ success: false, message: 'Target restaurant not found.' })
    }

    const categoryName = String(req.body.category || 'Biryani').trim()
    const categoryDoc = await Category.findOne({ name: categoryName }).lean()

    const price = Number(req.body.price)
    const itemId = `${restaurant.shopId}-${Date.now().toString().slice(-6)}`
    const qty = req.body.qty !== undefined ? Math.max(0, Number(req.body.qty)) : 20

    const created = await FoodItem.create({
      itemId,
      name: String(req.body.name).trim(),
      desc: String(req.body.desc || restaurant.name).trim(),
      price,
      priceMin: price,
      priceMax: req.body.priceMax !== undefined ? Number(req.body.priceMax) : price,
      isEstimate: Boolean(req.body.isEstimate),
      image: req.body.image || req.body.imageUrl || '',
      category: categoryDoc?._id || null,
      categoryName,
      restaurant: restaurant._id,
      shopId: restaurant.shopId,
      restName: restaurant.name,
      diet: req.body.diet || 'unknown',
      available: req.body.available !== undefined ? Boolean(req.body.available) : qty > 0,
      qty,
      out: qty <= 0,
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

    if (req.body.name !== undefined) doc.name = String(req.body.name).trim()
    if (req.body.desc !== undefined) doc.desc = String(req.body.desc).trim()
    if (req.body.price !== undefined) {
      const p = Number(req.body.price)
      doc.price = p
      doc.priceMin = p
      if (req.body.priceMax === undefined) doc.priceMax = p
    }
    if (req.body.priceMax !== undefined) doc.priceMax = Number(req.body.priceMax)
    if (req.body.category !== undefined) {
      doc.categoryName = String(req.body.category).trim()
      const catDoc = await Category.findOne({ name: doc.categoryName }).lean()
      doc.category = catDoc?._id || null
    }
    if (req.body.diet !== undefined) doc.diet = req.body.diet
    if (req.body.image !== undefined || req.body.imageUrl !== undefined) {
      doc.image = String(req.body.image ?? req.body.imageUrl ?? '')
    }
    if (req.body.qty !== undefined) {
      doc.qty = Math.max(0, Number(req.body.qty))
      doc.out = doc.qty <= 0
    }
    if (req.body.available !== undefined) {
      doc.available = Boolean(req.body.available)
      doc.out = !doc.available
    }

    await doc.save()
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
    const nextAvail = doc.available === false
    doc.available = nextAvail
    doc.out = !nextAvail
    if (nextAvail && doc.qty <= 0) doc.qty = 10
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
    await doc.deleteOne()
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
