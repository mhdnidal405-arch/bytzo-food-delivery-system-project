import Category from '../models/Category.js'
import FoodItem from '../models/FoodItem.js'
import Order from '../models/Order.js'
import PaymentMethod from '../models/PaymentMethod.js'
import Payout from '../models/Payout.js'
import Refund from '../models/Refund.js'
import Restaurant from '../models/Restaurant.js'
import Rider from '../models/Rider.js'
import StockRequest from '../models/StockRequest.js'
import User from '../models/User.js'
import { generateNextOrderId, getOrCreatePlatformSettings } from '../services/orderService.js'
import {
  formatFoodItem,
  formatOrder,
  formatPaymentMethod,
  formatPayout,
  formatRefund,
  formatRider,
  formatStockRequest,
  nowTime,
} from '../utils/formatters.js'

export async function getAdminDashboard(req, res, next) {
  try {
    const [
      orders,
      riders,
      methods,
      settings,
      refunds,
      stockRequests,
      payouts,
      customers,
    ] = await Promise.all([
      Order.find().sort({ orderAt: -1 }).lean(),
      Rider.find().sort({ createdAt: 1 }).lean(),
      PaymentMethod.find().sort({ sortOrder: 1, name: 1 }).lean(),
      getOrCreatePlatformSettings(),
      Refund.find().sort({ at: 1 }).lean(),
      StockRequest.find().sort({ createdAt: 1 }).lean(),
      Payout.find().sort({ requestedAt: 1 }).lean(),
      User.find({ role: 'customer' }).sort({ createdAt: -1 }).lean(),
    ])

    res.json({
      success: true,
      orders: orders.map(formatOrder),
      riders: riders.map(formatRider),
      methods: methods.map(formatPaymentMethod),
      fees: {
        delivery: settings.delivery,
        gst: settings.gst,
        min: settings.min,
        cod: settings.cod,
      },
      refundHours: settings.refundHours,
      refundLimit: settings.refundLimit,
      refunds: refunds.map(formatRefund),
      stockRequests: stockRequests.map(formatStockRequest),
      payoutRequests: payouts.map(formatPayout),
      customers: customers.map((c) => ({
        id: String(c._id),
        name: c.name,
        email: c.email || '',
        phone: c.phone || '',
        status: c.status,
        at: c.createdAt ? new Date(c.createdAt).getTime() : Date.now(),
      })),
    })
  } catch (err) {
    next(err)
  }
}

export async function listAdminOrders(req, res, next) {
  try {
    const filter = {}
    if (req.query.status && req.query.status !== 'all') {
      filter.status = String(req.query.status)
    }
    if (req.query.q) {
      const rx = new RegExp(
        String(req.query.q).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
        'i'
      )
      filter.$or = [{ orderId: rx }, { cust: rx }, { rest: rx }]
    }
    const docs = await Order.find(filter).sort({ orderAt: -1 }).lean()
    res.json({ success: true, orders: docs.map(formatOrder) })
  } catch (err) {
    next(err)
  }
}

export async function simulateAdminTestOrder(req, res, next) {
  try {
    const NAMES = ['Aarav Rao', 'Meera Nair', 'Joel Thomas', 'Anjana K', 'Rahul S', 'Fathima B', 'Nikhil P', 'Sneha M']
    const PAYS = ['UPI', 'Card', 'Wallets', 'Cash on Delivery']
    const settings = await getOrCreatePlatformSettings()
    const openRests = await Restaurant.find({ open: true }).lean()
    const allRests = openRests.length ? openRests : await Restaurant.find().lean()
    const rest = allRests[Math.floor(Math.random() * allRests.length)]
    if (!rest) {
      return res.status(400).json({ success: false, message: 'No restaurants available in database.' })
    }

    const itemsList = await FoodItem.find({ restaurant: rest._id, available: true, out: false }).lean()
    const count = 1 + Math.floor(Math.random() * 3)
    let subtotal = 0
    const chosen = []
    const lineItems = []

    for (let i = 0; i < count; i++) {
      const m = itemsList.length ? itemsList[Math.floor(Math.random() * itemsList.length)] : null
      const p = m ? Number(m.priceMin ?? m.price ?? 150) : 150 + Math.floor(Math.random() * 200)
      subtotal += p
      if (m) {
        chosen.push(`${m.name} ×1`)
        lineItems.push({
          foodItem: m._id,
          itemId: m.itemId,
          name: m.name,
          price: p,
          qty: 1,
          shopId: rest.shopId,
          rest: rest.name,
        })
      }
    }

    const deliveryFee = Number(settings.delivery ?? 30)
    const gst = +((subtotal * (Number(settings.gst ?? 5) / 100)).toFixed(2))
    const total = +(subtotal + deliveryFee + gst).toFixed(2)
    const pay = PAYS[Math.floor(Math.random() * PAYS.length)]
    const orderId = await generateNextOrderId()

    const created = await Order.create({
      orderId,
      cust: NAMES[Math.floor(Math.random() * NAMES.length)],
      restaurant: rest._id,
      rest: rest.name,
      items: count,
      lines: chosen.join(', ') || `${count} items`,
      lineItems,
      subtotal,
      deliveryFee,
      gst,
      discount: 0,
      tip: 0,
      total,
      pay,
      methodLabel: pay,
      paymentStatus: pay === 'Cash on Delivery' ? 'cod' : 'paid',
      paymentBadge: pay === 'Cash on Delivery' ? 'COD CONFIRMED (TEST MODE)' : 'PAID (TEST MODE)',
      txnId: `TXN_TEST_${Math.floor(100000 + Math.random() * 899999)}`,
      status: 'new',
      stageIndex: 1,
      placedAt: `Today, ${nowTime()}`,
      orderAt: Date.now(),
      isTestOrder: true,
    })

    res.status(201).json({ success: true, order: formatOrder(created) })
  } catch (err) {
    next(err)
  }
}

export async function assignRiderToOrder(req, res, next) {
  try {
    const order = await Order.findOne({ orderId: decodeURIComponent(String(req.params.id)) })
    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found.' })
    }
    if (order.status === 'cancel' || order.status === 'done') {
      return res.status(400).json({ success: false, message: 'Cannot assign rider to a closed order.' })
    }

    const rider = await Rider.findOne({ riderId: String(req.body.riderId || '').trim() })
    if (!rider) {
      return res.status(404).json({ success: false, message: 'Rider not found.' })
    }
    if (rider.status !== 'available') {
      return res.status(400).json({ success: false, message: `${rider.name} is not available.` })
    }

    order.rider = rider.riderId
    order.riderRef = rider._id
    order.status = 'way'
    order.stageIndex = 3
    if (!order.recvAt) order.recvAt = nowTime()
    await order.save()

    rider.status = 'delivering'
    rider.order = order.orderId
    rider.orderRef = order._id
    rider.prog = 0.05
    rider.seen = 'just now'
    if (!rider.assignedOrders.some((id) => String(id) === String(order._id))) {
      rider.assignedOrders.push(order._id)
    }
    await rider.save()

    res.json({
      success: true,
      order: formatOrder(order),
      rider: formatRider(rider),
    })
  } catch (err) {
    next(err)
  }
}

export async function listCustomers(req, res, next) {
  try {
    const users = await User.find({ role: 'customer' }).sort({ createdAt: -1 }).lean()
    res.json({
      success: true,
      customers: users.map((u) => ({
        id: String(u._id),
        name: u.name,
        email: u.email || '',
        phone: u.phone || '',
        status: u.status,
        at: u.createdAt ? new Date(u.createdAt).getTime() : Date.now(),
      })),
    })
  } catch (err) {
    next(err)
  }
}

export async function listRiders(req, res, next) {
  try {
    const docs = await Rider.find().sort({ createdAt: 1 }).lean()
    res.json({ success: true, riders: docs.map(formatRider) })
  } catch (err) {
    next(err)
  }
}

export async function createRider(req, res, next) {
  try {
    const name = String(req.body.name || '').trim()
    const phone = String(req.body.phone || '—').trim() || '—'
    const riderId = `R-${String(Date.now()).slice(-5)}`
    const created = await Rider.create({
      riderId,
      name,
      phone,
      status: 'available',
      order: null,
      seen: 'just now',
    })
    res.status(201).json({ success: true, rider: formatRider(created) })
  } catch (err) {
    next(err)
  }
}

export async function toggleRiderOnline(req, res, next) {
  try {
    const rider = await Rider.findOne({ riderId: decodeURIComponent(String(req.params.id)) })
    if (!rider) {
      return res.status(404).json({ success: false, message: 'Rider not found.' })
    }
    if (rider.status === 'delivering') {
      return res.status(400).json({ success: false, message: 'Complete active delivery first.' })
    }
    const online = Boolean(req.body.online)
    rider.status = online ? 'available' : 'offline'
    rider.seen = 'just now'
    await rider.save()
    res.json({ success: true, rider: formatRider(rider) })
  } catch (err) {
    next(err)
  }
}

export async function completeRiderDelivery(req, res, next) {
  try {
    const rider = await Rider.findOne({ riderId: decodeURIComponent(String(req.params.id)) })
    if (!rider) {
      return res.status(404).json({ success: false, message: 'Rider not found.' })
    }

    let updatedOrder = null
    if (rider.order) {
      const order = await Order.findOne({ orderId: rider.order })
      if (order && order.status !== 'cancel') {
        order.status = 'done'
        order.stageIndex = 4
        order.doneAt = nowTime()
        if (!order.recvAt) order.recvAt = order.doneAt
        if (order.pay === 'Cash on Delivery') order.paymentStatus = 'paid'
        await order.save()
        updatedOrder = formatOrder(order)
      }
    }

    rider.status = 'available'
    rider.order = null
    rider.orderRef = null
    rider.prog = null
    rider.seen = 'just now'
    await rider.save()

    res.json({ success: true, rider: formatRider(rider), order: updatedOrder })
  } catch (err) {
    next(err)
  }
}

export async function deleteRider(req, res, next) {
  try {
    const rider = await Rider.findOne({ riderId: decodeURIComponent(String(req.params.id)) })
    if (!rider) {
      return res.status(404).json({ success: false, message: 'Rider not found.' })
    }
    if (rider.status === 'delivering') {
      return res.status(400).json({ success: false, message: 'Cannot delete a rider currently on delivery.' })
    }
    await rider.deleteOne()
    res.json({ success: true, message: `${rider.name} deleted` })
  } catch (err) {
    next(err)
  }
}

const DEFAULT_METHODS_META = {
  UPI: { meta: 'Google Pay, PhonePe, Paytm, BHIM', on: true, sortOrder: 1 },
  Cards: { meta: 'Visa, Mastercard, RuPay', on: true, sortOrder: 2 },
  Wallets: { meta: 'Paytm, Amazon Pay, PhonePe wallet', on: true, sortOrder: 3 },
  'Net Banking': { meta: 'All major Indian banks', on: false, sortOrder: 4 },
  'Cash on Delivery': { meta: 'Pay the delivery partner in cash', on: true, sortOrder: 5 },
}

export async function togglePaymentMethod(req, res, next) {
  try {
    const idParam = String(req.params.id || '')
    const decodedName = decodeURIComponent(idParam)
    let method = /^[0-9a-fA-F]{24}$/.test(idParam)
      ? await PaymentMethod.findById(idParam)
      : await PaymentMethod.findOne({ name: decodedName })

    if (!method && DEFAULT_METHODS_META[decodedName]) {
      const def = DEFAULT_METHODS_META[decodedName]
      method = await PaymentMethod.create({
        name: decodedName,
        meta: def.meta,
        on: !def.on,
        sortOrder: def.sortOrder,
      })
      return res.json({ success: true, method: formatPaymentMethod(method) })
    }

    if (!method) {
      return res.status(404).json({ success: false, message: 'Payment method not found.' })
    }
    method.on = !method.on
    await method.save()
    res.json({ success: true, method: formatPaymentMethod(method) })
  } catch (err) {
    next(err)
  }
}

export async function updatePlatformSettings(req, res, next) {
  try {
    const settings = await getOrCreatePlatformSettings()
    if (req.body.delivery !== undefined) settings.delivery = Math.max(0, Number(req.body.delivery) || 0)
    if (req.body.gst !== undefined) settings.gst = Math.max(0, Number(req.body.gst) || 0)
    if (req.body.min !== undefined) settings.min = Math.max(0, Number(req.body.min) || 0)
    if (req.body.cod !== undefined) settings.cod = Math.max(0, Number(req.body.cod) || 0)
    if (req.body.refundHours !== undefined) {
      settings.refundHours = Math.max(1, Math.min(720, parseInt(req.body.refundHours, 10) || 24))
    }
    await settings.save()
    res.json({
      success: true,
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

export async function issueRefund(req, res, next) {
  try {
    const orderId = decodeURIComponent(String(req.params.id || ''))
    const reason = String(req.body.reason || '').trim()
    const order = await Order.findOne({ orderId })
    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found.' })
    }
    if (order.refunded) {
      return res.status(409).json({ success: false, message: 'Order has already been refunded.' })
    }
    if (/cash|cod/i.test(order.pay)) {
      return res.status(400).json({ success: false, message: 'COD orders are not eligible for online refund.' })
    }
    if (order.status !== 'cancel' && order.status !== 'done') {
      return res.status(400).json({
        success: false,
        message: 'Only delivered or cancelled prepaid orders can be refunded.',
      })
    }

    const settings = await getOrCreatePlatformSettings()
    const used = await Refund.countDocuments({ cust: order.cust })
    if (used >= settings.refundLimit) {
      return res.status(400).json({
        success: false,
        message: `Limit reached (${used}/${settings.refundLimit})`,
      })
    }
    if (!order.orderAt) {
      return res.status(400).json({ success: false, message: 'No order time on record' })
    }
    if (Date.now() - order.orderAt > settings.refundHours * 3600000) {
      return res.status(400).json({
        success: false,
        message: `Ordered over ${settings.refundHours}h ago`,
      })
    }

    const countAll = await Refund.countDocuments()
    const refundDoc = await Refund.create({
      refundId: `RF-${1001 + countAll}`,
      orderRef: order._id,
      order: order.orderId,
      customer: order.customer || null,
      cust: order.cust,
      amt: order.total,
      orderAt: order.orderAt,
      at: Date.now(),
      reason,
      pay: order.pay,
      n: used + 1,
      issuedBy: req.user._id,
    })

    order.refunded = true
    order.paymentStatus = 'refunded'
    order.refund = `Refunded ₹${order.total} at ${nowTime()}`
    await order.save()

    res.status(201).json({
      success: true,
      refund: formatRefund(refundDoc),
      order: formatOrder(order),
    })
  } catch (err) {
    next(err)
  }
}

export async function listStockRequests(req, res, next) {
  try {
    const docs = await StockRequest.find().sort({ createdAt: 1 }).lean()
    res.json({ success: true, stockRequests: docs.map(formatStockRequest) })
  } catch (err) {
    next(err)
  }
}

export async function resolveStockRequest(req, res, next) {
  try {
    const reqDoc = await StockRequest.findOne({ requestId: decodeURIComponent(String(req.params.id)) })
    if (!reqDoc) {
      return res.status(404).json({ success: false, message: 'Stock request not found.' })
    }
    if (reqDoc.st !== 'pending') {
      return res.status(409).json({ success: false, message: 'Request has already been resolved.' })
    }

    const decision = req.body.decision === 'ok' ? 'ok' : 'no'
    reqDoc.st = decision
    reqDoc.reviewedBy = req.user._id
    reqDoc.reviewedAt = new Date()
    await reqDoc.save()

    let updatedFood = null
    if (decision === 'ok') {
      const restDoc = await Restaurant.findById(reqDoc.restaurant)
      if (!restDoc) {
        return res.status(404).json({ success: false, message: 'Associated restaurant not found.' })
      }

      if (reqDoc.type === 'add') {
        const catDoc = await Category.findOne({ name: reqDoc.category || 'Biryani' }).lean()
        const qty = Math.max(0, Number(reqDoc.qty) || 20)
        const price = Math.max(0, Number(reqDoc.price) || 100)
        const createdFood = await FoodItem.create({
          itemId: `${restDoc.shopId}-${Date.now().toString().slice(-6)}`,
          name: reqDoc.name,
          desc: reqDoc.desc || restDoc.name,
          price,
          priceMin: price,
          priceMax: price,
          isEstimate: false,
          image: reqDoc.image || '',
          imagePublicId: reqDoc.imagePublicId || '',
          category: catDoc?._id || null,
          categoryName: reqDoc.category || 'Biryani',
          restaurant: restDoc._id,
          shopId: restDoc.shopId,
          restName: restDoc.name,
          diet: reqDoc.diet || 'unknown',
          available: qty > 0,
          qty,
          out: qty <= 0,
        })
        updatedFood = formatFoodItem(createdFood)
      } else {
        const foodDoc = await FoodItem.findOne({
          restaurant: restDoc._id,
          name: reqDoc.name,
        })
        if (foodDoc) {
          if (reqDoc.type === 'qty') {
            foodDoc.qty = Math.max(0, Number(reqDoc.qty) || 0)
            foodDoc.out = foodDoc.qty <= 0
            foodDoc.available = foodDoc.qty > 0
          } else if (reqDoc.type === 'out') {
            foodDoc.out = true
            foodDoc.available = false
          } else if (reqDoc.type === 'in') {
            foodDoc.out = false
            foodDoc.available = true
            if (foodDoc.qty <= 0) foodDoc.qty = reqDoc.qty || 10
          }
          await foodDoc.save()
          updatedFood = formatFoodItem(foodDoc)
        }
      }
    }

    res.json({
      success: true,
      stockRequest: formatStockRequest(reqDoc),
      food: updatedFood,
    })
  } catch (err) {
    next(err)
  }
}

export async function listAdminPayouts(req, res, next) {
  try {
    const docs = await Payout.find().sort({ requestedAt: 1 }).lean()
    res.json({ success: true, payoutRequests: docs.map(formatPayout) })
  } catch (err) {
    next(err)
  }
}

export async function markPayoutPaid(req, res, next) {
  try {
    const payout = await Payout.findOne({ payoutId: decodeURIComponent(String(req.params.id)) })
    if (!payout) {
      return res.status(404).json({ success: false, message: 'Payout request not found.' })
    }
    if (payout.st === 'paid') {
      return res.status(409).json({ success: false, message: 'Payout has already been processed.' })
    }

    payout.st = 'paid'
    payout.paidAt = nowTime()
    payout.processedBy = req.user._id
    payout.completedAt = new Date()
    await payout.save()

    res.json({ success: true, payout: formatPayout(payout) })
  } catch (err) {
    next(err)
  }
}
