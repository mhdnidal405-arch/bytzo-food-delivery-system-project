import Order from '../models/Order.js'
import PaymentMethod from '../models/PaymentMethod.js'
import Rider from '../models/Rider.js'
import { createValidatedOrder, getOrCreatePlatformSettings } from '../services/orderService.js'
import { formatOrder, formatPaymentMethod, formatRider, nowTime } from '../utils/formatters.js'

export async function getPaymentConfig(req, res, next) {
  try {
    const [methods, settings] = await Promise.all([
      PaymentMethod.find().sort({ sortOrder: 1, name: 1 }).lean(),
      getOrCreatePlatformSettings(),
    ])
    res.json({
      success: true,
      methods: methods.map(formatPaymentMethod),
      fees: {
        delivery: settings.delivery,
        gst: settings.gst,
        min: settings.min,
        cod: settings.cod,
      },
      refundHours: settings.refundHours,
      refundLimit: settings.refundLimit,
    })
  } catch (err) {
    next(err)
  }
}

export async function placeOrder(req, res, next) {
  try {
    const created = await createValidatedOrder({
      body: req.body,
      user: req.user || null,
    })

    // Remember guest session orders so tracking works across refreshes without exposing other customers' orders
    if (!req.user && req.session) {
      const list = Array.isArray(req.session.guestOrderIds) ? req.session.guestOrderIds : []
      req.session.guestOrderIds = [created.orderId, ...list].slice(0, 20)
    }

    res.status(201).json({
      success: true,
      order: formatOrder(created),
    })
  } catch (err) {
    next(err)
  }
}

export async function getMyOrders(req, res, next) {
  try {
    const user = req.user
    const orClauses = [{ customer: user._id }]
    if (user.email) orClauses.push({ custEmail: user.email.toLowerCase() })
    if (user.phone) orClauses.push({ custPhone: user.phone })

    const docs = await Order.find({ $or: orClauses }).sort({ orderAt: -1 }).lean()
    res.json({
      success: true,
      orders: docs.map(formatOrder),
    })
  } catch (err) {
    next(err)
  }
}

export async function getTrackedOrders(req, res, next) {
  try {
    const user = req.user
    let docs = []
    if (user?.role === 'admin') {
      docs = await Order.find().sort({ orderAt: -1 }).limit(50).lean()
    } else if (user?.role === 'owner') {
      const filter = user.restaurant
        ? { $or: [{ restaurant: user.restaurant }, { rest: user.restaurantName }] }
        : { rest: user.restaurantName }
      docs = await Order.find(filter).sort({ orderAt: -1 }).limit(50).lean()
    } else if (user?.role === 'customer') {
      const orClauses = [{ customer: user._id }]
      if (user.email) orClauses.push({ custEmail: user.email.toLowerCase() })
      const guestIds = Array.isArray(req.session?.guestOrderIds) ? req.session.guestOrderIds : []
      if (guestIds.length) orClauses.push({ orderId: { $in: guestIds } })
      docs = await Order.find({ $or: orClauses }).sort({ orderAt: -1 }).limit(30).lean()
    } else {
      const guestIds = Array.isArray(req.session?.guestOrderIds) ? req.session.guestOrderIds : []
      if (guestIds.length) {
        docs = await Order.find({ orderId: { $in: guestIds } }).sort({ orderAt: -1 }).lean()
      }
    }

    // Also include basic rider display details (name, phone, riderId, order) for tracked orders
    const riderIds = docs.map((d) => d.rider).filter(Boolean)
    const riderDocs = riderIds.length
      ? await Rider.find({ riderId: { $in: riderIds } }).lean()
      : []

    res.json({
      success: true,
      orders: docs.map(formatOrder),
      riders: riderDocs.map(formatRider),
    })
  } catch (err) {
    next(err)
  }
}

export async function getOrderById(req, res, next) {
  try {
    const decoded = decodeURIComponent(String(req.params.id || ''))
    const order =
      (await Order.findOne({ orderId: decoded })) ||
      (/^[0-9a-fA-F]{24}$/.test(decoded) ? await Order.findById(decoded) : null)

    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found.' })
    }

    const user = req.user
    const guestIds = Array.isArray(req.session?.guestOrderIds) ? req.session.guestOrderIds : []
    const isGuestOwner = guestIds.includes(order.orderId)

    let authorized = false
    if (user?.role === 'admin') {
      authorized = true
    } else if (user?.role === 'owner') {
      authorized =
        (user.restaurant && order.restaurant && String(order.restaurant) === String(user.restaurant)) ||
        (user.restaurantName && order.rest === user.restaurantName)
    } else if (user?.role === 'customer') {
      authorized =
        (order.customer && String(order.customer) === String(user._id)) ||
        (user.email && order.custEmail === user.email.toLowerCase()) ||
        isGuestOwner
    } else if (isGuestOwner) {
      authorized = true
    }

    if (!authorized) {
      return res.status(403).json({
        success: false,
        message: 'You are not authorized to view this order.',
      })
    }

    const riderDoc = order.rider ? await Rider.findOne({ riderId: order.rider }).lean() : null
    res.json({
      success: true,
      order: formatOrder(order),
      rider: riderDoc ? formatRider(riderDoc) : null,
    })
  } catch (err) {
    next(err)
  }
}

export async function updateOrderStatus(req, res, next) {
  try {
    const decoded = decodeURIComponent(String(req.params.id || ''))
    const order = await Order.findOne({ orderId: decoded })
    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found.' })
    }

    if (req.user.role === 'owner') {
      const ownsById =
        req.user.restaurant && order.restaurant && String(order.restaurant) === String(req.user.restaurant)
      const ownsByName = req.user.restaurantName && order.rest === req.user.restaurantName
      if (!ownsById && !ownsByName) {
        return res.status(403).json({
          success: false,
          message: 'You can only manage orders for your own restaurant.',
        })
      }
    }

    const newStatus = String(req.body.status || '').trim()
    if (!['prep', 'way', 'done'].includes(newStatus)) {
      return res.status(400).json({ success: false, message: 'Invalid order status update.' })
    }
    if (order.status === 'cancel') {
      return res.status(400).json({ success: false, message: 'Cancelled orders cannot be updated.' })
    }

    order.status = newStatus
    if (newStatus === 'prep') {
      if (!order.recvAt) order.recvAt = nowTime()
      order.doneAt = null
      order.stageIndex = 2
    } else if (newStatus === 'way') {
      if (!order.recvAt) order.recvAt = nowTime()
      order.doneAt = null
      order.stageIndex = 3
    } else if (newStatus === 'done') {
      if (!order.recvAt) order.recvAt = nowTime()
      order.doneAt = nowTime()
      order.stageIndex = 4
      if (order.pay === 'Cash on Delivery') {
        order.paymentStatus = 'paid'
      }
    }

    await order.save()

    if (newStatus === 'done' && order.rider) {
      await Rider.updateMany(
        { order: order.orderId },
        { $set: { status: 'available', order: null, orderRef: null, prog: null } }
      )
    }

    res.json({ success: true, order: formatOrder(order) })
  } catch (err) {
    next(err)
  }
}

export async function cancelOrder(req, res, next) {
  try {
    const decoded = decodeURIComponent(String(req.params.id || ''))
    const order = await Order.findOne({ orderId: decoded })
    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found.' })
    }

    if (req.user.role === 'customer') {
      const isMine =
        (order.customer && String(order.customer) === String(req.user._id)) ||
        (req.user.email && order.custEmail === req.user.email.toLowerCase())
      if (!isMine) {
        return res.status(403).json({ success: false, message: 'Cannot cancel another user order.' })
      }
      if (order.status !== 'new') {
        return res.status(400).json({
          success: false,
          message: 'Orders can only be cancelled before kitchen preparation begins.',
        })
      }
    } else if (req.user.role === 'owner') {
      return res.status(403).json({ success: false, message: 'Only admins or customers can cancel orders.' })
    }

    if (order.status === 'cancel' || order.status === 'done') {
      return res.status(400).json({
        success: false,
        message: 'Completed or already cancelled orders cannot be cancelled.',
      })
    }

    const isCod = /cash|cod/i.test(order.pay)
    order.status = 'cancel'
    order.stageIndex = 0
    order.cancelAt = nowTime()
    order.cancelReason = String(req.body.reason || 'Cancelled').trim()
    order.cancelNote = String(req.body.note || '').trim()
    order.refund = isCod ? 'None (COD)' : `Refund of ₹${order.total} pending`

    await order.save()

    if (order.rider) {
      await Rider.updateMany(
        { riderId: order.rider, order: order.orderId },
        { $set: { status: 'available', order: null, orderRef: null, prog: null } }
      )
    }

    res.json({ success: true, order: formatOrder(order) })
  } catch (err) {
    next(err)
  }
}
