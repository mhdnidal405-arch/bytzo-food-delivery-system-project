import FoodItem from '../models/FoodItem.js'
import Order from '../models/Order.js'
import Payout from '../models/Payout.js'
import Restaurant from '../models/Restaurant.js'
import Rider from '../models/Rider.js'
import StockRequest from '../models/StockRequest.js'
import {
  formatFoodItem,
  formatOrder,
  formatPayout,
  formatRestaurant,
  formatRider,
  formatStockRequest,
  nowTime,
} from '../utils/formatters.js'

/**
 * Resolve the authenticated owner's single restaurant from server session/user record.
 * Never trusts restaurant identifiers supplied in request payloads.
 */
async function resolveOwnerRestaurant(user) {
  let rest = null
  if (user.restaurant) {
    rest = await Restaurant.findById(user.restaurant).lean()
  }
  if (!rest && user.shopId != null) {
    rest = await Restaurant.findOne({ shopId: user.shopId }).lean()
  }
  if (!rest && user.restaurantName) {
    rest = await Restaurant.findOne({ name: user.restaurantName }).lean()
  }
  return rest
}

export async function getOwnerDashboard(req, res, next) {
  try {
    const rest = await resolveOwnerRestaurant(req.user)
    if (!rest) {
      return res.status(404).json({
        success: false,
        message: 'No restaurant is associated with this owner account.',
      })
    }

    const [orders, menuItems, stockRequests, payouts] = await Promise.all([
      Order.find({ $or: [{ restaurant: rest._id }, { rest: rest.name }] })
        .sort({ orderAt: -1 })
        .lean(),
      FoodItem.find({ restaurant: rest._id }).sort({ name: 1 }).lean(),
      StockRequest.find({ $or: [{ restaurant: rest._id }, { rest: rest.name }] })
        .sort({ createdAt: 1 })
        .lean(),
      Payout.find({ $or: [{ restaurant: rest._id }, { rest: rest.name }] })
        .sort({ requestedAt: 1 })
        .lean(),
    ])

    // Only expose riders assigned to this owner's orders or general availability summary
    const assignedRiderIds = orders.map((o) => o.rider).filter(Boolean)
    const riders = await Rider.find(
      assignedRiderIds.length
        ? { $or: [{ riderId: { $in: assignedRiderIds } }, { status: { $in: ['available', 'offline'] } }] }
        : {}
    )
      .sort({ createdAt: 1 })
      .lean()

    res.json({
      success: true,
      restaurant: formatRestaurant(rest, menuItems),
      orders: orders.map(formatOrder),
      menu: menuItems.map(formatFoodItem),
      stockRequests: stockRequests.map(formatStockRequest),
      payoutRequests: payouts.map(formatPayout),
      riders: riders.map((r) => ({
        ...formatRider(r),
        // Hide orders belonging to other restaurants
        order: orders.some((o) => o.orderId === r.order) ? r.order : null,
      })),
    })
  } catch (err) {
    next(err)
  }
}

export async function getOwnerOrders(req, res, next) {
  try {
    const rest = await resolveOwnerRestaurant(req.user)
    if (!rest) {
      return res.status(404).json({ success: false, message: 'Owner restaurant not found.' })
    }
    const orders = await Order.find({ $or: [{ restaurant: rest._id }, { rest: rest.name }] })
      .sort({ orderAt: -1 })
      .lean()
    res.json({ success: true, orders: orders.map(formatOrder) })
  } catch (err) {
    next(err)
  }
}

export async function getOwnerMenu(req, res, next) {
  try {
    const rest = await resolveOwnerRestaurant(req.user)
    if (!rest) {
      return res.status(404).json({ success: false, message: 'Owner restaurant not found.' })
    }
    const items = await FoodItem.find({ restaurant: rest._id }).sort({ name: 1 }).lean()
    res.json({ success: true, menu: items.map(formatFoodItem) })
  } catch (err) {
    next(err)
  }
}

export async function getOwnerRequests(req, res, next) {
  try {
    const rest = await resolveOwnerRestaurant(req.user)
    if (!rest) {
      return res.status(404).json({ success: false, message: 'Owner restaurant not found.' })
    }
    const docs = await StockRequest.find({ $or: [{ restaurant: rest._id }, { rest: rest.name }] })
      .sort({ createdAt: 1 })
      .lean()
    res.json({ success: true, stockRequests: docs.map(formatStockRequest) })
  } catch (err) {
    next(err)
  }
}

export async function submitOwnerStockRequest(req, res, next) {
  try {
    const rest = await resolveOwnerRestaurant(req.user)
    if (!rest) {
      return res.status(404).json({ success: false, message: 'Owner restaurant not found.' })
    }

    const type = String(req.body.type || '').trim()
    const name = String(req.body.name || '').trim()
    const price = Number(req.body.price || 0)
    const qty = Number(req.body.qty || 0)
    const category = String(req.body.category || 'Biryani').trim()
    const diet = ['veg', 'nonveg', 'unknown'].includes(req.body.diet) ? req.body.diet : 'unknown'

    let foodItem = null
    if (type !== 'add') {
      foodItem = await FoodItem.findOne({ restaurant: rest._id, name }).lean()
      if (!foodItem) {
        return res.status(404).json({
          success: false,
          message: `"${name}" does not belong to ${rest.name}.`,
        })
      }
    }

    const created = await StockRequest.create({
      requestId: `R${Date.now()}${Math.floor(Math.random() * 90 + 10)}`,
      restaurant: rest._id,
      rest: rest.name,
      foodItem: foodItem?._id || null,
      type,
      name,
      price: type === 'add' ? Math.max(1, price) : foodItem?.price ?? 0,
      qty: Math.max(0, qty),
      category,
      diet,
      desc: String(req.body.desc || rest.name).trim(),
      image: String(req.body.image || '').trim(),
      imagePublicId: String(req.body.imagePublicId || req.body.publicId || '').trim(),
      st: 'pending',
      at: nowTime(),
      requestedBy: req.user._id,
    })

    res.status(201).json({
      success: true,
      stockRequest: formatStockRequest(created),
    })
  } catch (err) {
    next(err)
  }
}

export async function getOwnerPayouts(req, res, next) {
  try {
    const rest = await resolveOwnerRestaurant(req.user)
    if (!rest) {
      return res.status(404).json({ success: false, message: 'Owner restaurant not found.' })
    }

    const [payouts, dueOrders] = await Promise.all([
      Payout.find({ $or: [{ restaurant: rest._id }, { rest: rest.name }] })
        .sort({ requestedAt: 1 })
        .lean(),
      Order.find({
        $or: [{ restaurant: rest._id }, { rest: rest.name }],
        status: 'done',
        payout: null,
      }).lean(),
    ])

    const dueAmount = dueOrders.reduce((acc, o) => acc + Number(o.total || 0), 0)
    res.json({
      success: true,
      payoutRequests: payouts.map(formatPayout),
      dueOrders: dueOrders.map(formatOrder),
      dueAmount,
    })
  } catch (err) {
    next(err)
  }
}

export async function requestOwnerPayout(req, res, next) {
  try {
    const rest = await resolveOwnerRestaurant(req.user)
    if (!rest) {
      return res.status(404).json({ success: false, message: 'Owner restaurant not found.' })
    }

    const dueOrders = await Order.find({
      $or: [{ restaurant: rest._id }, { rest: rest.name }],
      status: 'done',
      payout: null,
    })

    if (!dueOrders.length) {
      return res.status(400).json({
        success: false,
        message: 'No completed unsettled orders eligible for payout.',
      })
    }

    const payoutId = `P${Date.now()}${Math.floor(Math.random() * 90 + 10)}`
    const amount = +dueOrders.reduce((acc, o) => acc + Number(o.total || 0), 0).toFixed(2)
    const orderIds = dueOrders.map((o) => o.orderId)
    const orderRefs = dueOrders.map((o) => o._id)

    // Atomically lock orders to this payoutId only if payout is still null
    const lockResult = await Order.updateMany(
      { _id: { $in: orderRefs }, payout: null, status: 'done' },
      { $set: { payout: payoutId } }
    )
    if (!lockResult.modifiedCount) {
      return res.status(409).json({
        success: false,
        message: 'Orders were already claimed by another payout request.',
      })
    }

    const payout = await Payout.create({
      payoutId,
      restaurant: rest._id,
      rest: rest.name,
      orders: orderIds,
      orderRefs,
      amount,
      st: 'pending',
      at: nowTime(),
      requestedBy: req.user._id,
      requestedAt: new Date(),
    })

    res.status(201).json({
      success: true,
      payout: formatPayout(payout),
      orderIds,
    })
  } catch (err) {
    next(err)
  }
}
