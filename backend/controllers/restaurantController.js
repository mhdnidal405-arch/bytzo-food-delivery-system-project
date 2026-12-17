import FoodItem from '../models/FoodItem.js'
import Restaurant from '../models/Restaurant.js'
import StockRequest from '../models/StockRequest.js'
import User from '../models/User.js'
import { deleteImageIfUnused } from '../services/cloudinaryService.js'
import {
  getAllRestaurantsWithItems,
  getRestaurantWithItemsByIdentifier,
} from '../services/catalogService.js'
import { formatRestaurant } from '../utils/formatters.js'

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

export async function listRestaurants(req, res, next) {
  try {
    const filter = {}
    if (req.query.open === 'true') filter.open = true
    if (req.query.open === 'false') filter.open = false
    if (req.query.approved === 'true') filter.approved = true
    if (req.query.approved === 'false') filter.approved = false
    if (req.query.group && req.query.group !== 'all') {
      filter.group = String(req.query.group).trim()
    }
    if (req.query.q) {
      const q = String(req.query.q).trim()
      const rx = new RegExp(escapeRegex(q), 'i')
      filter.$or = [
        { name: rx },
        { meta: rx },
        { group: rx },
        { description: rx },
        { note: rx },
        { address: rx },
      ]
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
    const description = String(req.body.description ?? req.body.note ?? '').trim()
    const note = String(req.body.note ?? req.body.description ?? cuisine ?? '').trim()
    const address = String(req.body.address || '').trim()
    const phone = String(req.body.phone || '').trim()
    const group = String(req.body.group || 'Restaurants & Hotels').trim() || 'Restaurants & Hotels'
    const image = String(req.body.image || req.body.imageUrl || '').trim()
    const imagePublicId = image ? String(req.body.imagePublicId || req.body.publicId || '').trim() : ''

    const dup = await Restaurant.findOne({
      name: { $regex: new RegExp(`^${escapeRegex(name)}$`, 'i') },
    }).lean()
    if (dup) {
      return res.status(409).json({ success: false, message: 'Restaurant already exists.' })
    }

    const last = await Restaurant.findOne().sort({ shopId: -1 }).lean()
    const shopId = (last?.shopId || 0) + 1

    const meta =
      String(req.body.meta || '').trim() ||
      (cuisine ? `${group} • ${cuisine}` : group)

    const created = await Restaurant.create({
      shopId,
      name,
      group,
      meta,
      note: note || cuisine || 'Fresh dishes',
      description,
      address,
      phone,
      image,
      imagePublicId,
      open: req.body.open !== undefined ? Boolean(req.body.open) : true,
      approved: req.body.approved !== undefined ? Boolean(req.body.approved) : true,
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

    const oldPublicId = target.imagePublicId || ''
    const oldName = target.name

    if (req.body.name !== undefined) {
      const nextName = String(req.body.name || '').trim()
      if (!nextName) {
        return res.status(400).json({ success: false, message: 'Restaurant name cannot be empty.' })
      }
      const dup = await Restaurant.findOne({
        _id: { $ne: target._id },
        name: { $regex: new RegExp(`^${escapeRegex(nextName)}$`, 'i') },
      }).lean()
      if (dup) {
        return res.status(409).json({ success: false, message: 'Another restaurant already uses this name.' })
      }
      target.name = nextName
    }

    const stringFields = ['group', 'meta', 'note', 'description', 'address', 'phone']
    for (const f of stringFields) {
      if (req.body[f] !== undefined) {
        target[f] = String(req.body[f] ?? '').trim()
      }
    }
    if (req.body.description !== undefined && req.body.note === undefined && !target.note) {
      target.note = target.description
    }

    if (req.body.open !== undefined) target.open = Boolean(req.body.open)
    if (req.body.approved !== undefined) target.approved = Boolean(req.body.approved)

    if (req.body.image !== undefined || req.body.imageUrl !== undefined) {
      const nextImg = String(req.body.image ?? req.body.imageUrl ?? '').trim()
      target.image = nextImg
      if (!nextImg) {
        target.imagePublicId = ''
      } else if (req.body.imagePublicId !== undefined || req.body.publicId !== undefined) {
        target.imagePublicId = String(req.body.imagePublicId ?? req.body.publicId ?? '').trim()
      }
    } else if (req.body.imagePublicId !== undefined || req.body.publicId !== undefined) {
      target.imagePublicId = String(req.body.imagePublicId ?? req.body.publicId ?? '').trim()
    }

    await target.save()

    // Keep linked FoodItems & owner accounts in sync when restaurant is renamed
    if (target.name !== oldName) {
      await Promise.all([
        FoodItem.updateMany({ restaurant: target._id }, { $set: { restName: target.name } }),
        User.updateMany({ restaurant: target._id }, { $set: { restaurantName: target.name } }),
        StockRequest.updateMany({ restaurant: target._id }, { $set: { rest: target.name } }),
      ])
    }

    // Delete previous Cloudinary image ONLY after DB update succeeds
    if (oldPublicId && oldPublicId !== target.imagePublicId) {
      await deleteImageIfUnused(oldPublicId, {
        excludeModel: 'Restaurant',
        excludeId: target._id,
      })
    }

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

    const restPublicId = target.imagePublicId || ''
    const items = await FoodItem.find({ restaurant: target._id }, { imagePublicId: 1 }).lean()
    const itemPublicIds = items.map((i) => i.imagePublicId).filter(Boolean)

    await FoodItem.deleteMany({ restaurant: target._id })
    await StockRequest.deleteMany({ restaurant: target._id, st: 'pending' })
    await target.deleteOne()

    // Safely remove Cloudinary assets not shared by other records
    const uniquePublicIds = Array.from(new Set([restPublicId, ...itemPublicIds].filter(Boolean)))
    for (const pid of uniquePublicIds) {
      await deleteImageIfUnused(pid)
    }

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
