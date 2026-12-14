import FoodItem from '../models/FoodItem.js'
import Restaurant from '../models/Restaurant.js'
import { formatRestaurant } from '../utils/formatters.js'

/**
 * Fetch all restaurants populated with their menu items in the exact shape expected by frontend.
 */
export async function getAllRestaurantsWithItems(filter = {}) {
  const restaurants = await Restaurant.find(filter).sort({ shopId: 1 }).lean()
  const allItems = await FoodItem.find().sort({ shopId: 1, name: 1 }).lean()

  const itemsByShop = new Map()
  for (const item of allItems) {
    const key = String(item.restaurant)
    if (!itemsByShop.has(key)) itemsByShop.set(key, [])
    itemsByShop.get(key).push(item)
  }

  return restaurants.map((r) => formatRestaurant(r, itemsByShop.get(String(r._id)) || []))
}

export async function getRestaurantWithItemsByIdentifier(identifier) {
  let doc = null
  const numId = Number(identifier)
  if (!Number.isNaN(numId) && String(numId) === String(identifier).trim()) {
    doc = await Restaurant.findOne({ shopId: numId }).lean()
  }
  if (!doc) {
    const decoded = decodeURIComponent(String(identifier || ''))
    doc = await Restaurant.findOne({
      name: { $regex: new RegExp(`^${escapeRegex(decoded)}$`, 'i') },
    }).lean()
  }
  if (!doc && /^[0-9a-fA-F]{24}$/.test(String(identifier))) {
    doc = await Restaurant.findById(identifier).lean()
  }
  if (!doc) return null
  const items = await FoodItem.find({ restaurant: doc._id }).sort({ name: 1 }).lean()
  return formatRestaurant(doc, items)
}

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}
