import FoodItem from '../models/FoodItem.js'
import Restaurant from '../models/Restaurant.js'
import {
  getAllRestaurantsWithItems,
  getRestaurantWithItemsByIdentifier,
} from '../services/catalogService.js'
import { formatRestaurant } from '../utils/formatters.js'

export async function listRestaurants(req, res, next) {
  try {
    const filter = {}
    if (req.query.open === 'true') filter.open = true
    if (req.query.q) {
      const q = String(req.query.q).trim()
      const rx = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i')
      filter.$or = [{ name: rx }, { meta: rx }, { group: rx }]
    }
    const data = await getAllRestaurantsWithItems(filter)
    res.json({ success: true, restaurants: data })
  } catch (err) {
    next(err)
  }
}

export async function getRestaurantById(req, res, next) {
  try {
    const restaurant = await getRestaurantWithItemsByIdentifier(req.params.id)
    if (!restaurant) {
      return res.status(404).json({ success: false, message: 'Restaurant not found.' })
    }
    res.json({ success: true, restaurant })
  } catch (err) {
    next(err)
  }
}

export async function createRestaurant(req, res, next) {
  try {
    const name = String(req.body.name || '').trim()
    const cuisine = String(req.body.cuisine || '').trim()
    const note = String(req.body.note || '').trim()
    const address = String(req.body.address || '').trim()
    const phone = String(req.body.phone || '').trim()
    const group = String(req.body.group || 'Restaurants & Hotels').trim()

    const dup = await Restaurant.findOne({
      name: { $regex: new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') },
    }).lean()
    if (dup) {
      return res.status(409).json({ success: false, message: 'Restaurant already exists.' })
    }

    const last = await Restaurant.findOne().sort({ shopId: -1 }).lean()
    const shopId = Math.max(33, last?.shopId || 33) + 1

    const created = await Restaurant.create({
      shopId,
      name,
      group,
      meta: req.body.meta || `New • ${cuisine || 'Cuisine not set'}`,
      note: note || cuisine || 'Fresh dishes',
      address,
      phone,
      image: req.body.image || req.body.imageUrl || '',
      open: req.body.open !== undefined ? Boolean(req.body.open) : true,
      approved: true,
    })

    res.status(201).json({
      success: true,
      restaurant: formatRestaurant(created, []),
    })
  } catch (err) {
    next(err)
  }
}

export async function updateRestaurant(req, res, next) {
  try {
    const target = await findRestaurantDoc(req.params.id)
    if (!target) {
      return res.status(404).json({ success: false, message: 'Restaurant not found.' })
    }

    const fields = ['name', 'group', 'meta', 'note', 'description', 'image', 'address', 'phone', 'open', 'approved']
    for (const f of fields) {
      if (req.body[f] !== undefined) target[f] = req.body[f]
    }
    if (req.body.image === undefined && req.body.imageUrl !== undefined) {
      target.image = req.body.imageUrl
    }
    await target.save()

    const items = await FoodItem.find({ restaurant: target._id }).lean()
    res.json({ success: true, restaurant: formatRestaurant(target, items) })
  } catch (err) {
    next(err)
  }
}

export async function toggleRestaurantOpen(req, res, next) {
  try {
    const target = await findRestaurantDoc(req.params.id)
    if (!target) {
      return res.status(404).json({ success: false, message: 'Restaurant not found.' })
    }

    if (req.user.role === 'owner') {
      const ownsById = req.user.restaurant && String(req.user.restaurant) === String(target._id)
      const ownsByName =
        req.user.restaurantName &&
        req.user.restaurantName.toLowerCase() === target.name.toLowerCase()
      if (!ownsById && !ownsByName) {
        return res.status(403).json({
          success: false,
          message: 'You can only update your own restaurant.',
        })
      }
    }

    target.open = !target.open
    await target.save()

    const items = await FoodItem.find({ restaurant: target._id }).lean()
    res.json({ success: true, restaurant: formatRestaurant(target, items) })
  } catch (err) {
    next(err)
  }
}

export async function deleteRestaurant(req, res, next) {
  try {
    const target = await findRestaurantDoc(req.params.id)
    if (!target) {
      return res.status(404).json({ success: false, message: 'Restaurant not found.' })
    }
    await FoodItem.deleteMany({ restaurant: target._id })
    await target.deleteOne()
    res.json({ success: true, message: `${target.name} deleted`, id: target.shopId })
  } catch (err) {
    next(err)
  }
}

async function findRestaurantDoc(idParam) {
  const num = Number(idParam)
  if (!Number.isNaN(num) && String(num) === String(idParam).trim()) {
    const byNum = await Restaurant.findOne({ shopId: num })
    if (byNum) return byNum
  }
  if (/^[0-9a-fA-F]{24}$/.test(String(idParam))) {
    const byObjId = await Restaurant.findById(idParam)
    if (byObjId) return byObjId
  }
  return Restaurant.findOne({ name: decodeURIComponent(String(idParam)) })
}
