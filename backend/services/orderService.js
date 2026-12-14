import mongoose from 'mongoose'
import FoodItem from '../models/FoodItem.js'
import Order from '../models/Order.js'
import PaymentMethod from '../models/PaymentMethod.js'
import PlatformSettings from '../models/PlatformSettings.js'
import Restaurant from '../models/Restaurant.js'
import { AppError } from '../middleware/errorHandler.js'
import { nowTime } from '../utils/formatters.js'

const ADDON_ITEMS = {
  'mint-lemonade': {
    id: 'mint-lemonade',
    name: 'Mint Lime Fizz',
    note: 'Chilled • 350ml',
    usdPrice: 3.5,
    inrPrice: 88,
    icon: '🍹',
  },
  'truffle-fries': {
    id: 'truffle-fries',
    name: 'Herb Garlic Fries',
    note: 'Crispy • Sea Salt',
    usdPrice: 4.75,
    inrPrice: 119,
    icon: '🍟',
  },
  'matcha-cookie': {
    id: 'matcha-cookie',
    name: 'Matcha White Choc Cookie',
    note: 'Freshly Baked',
    usdPrice: 2.95,
    inrPrice: 74,
    icon: '🍪',
  },
}

const SAMPLE_CART_ITEMS = {
  'purple-harvest-bowl': {
    id: 'purple-harvest-bowl',
    name: 'Purple Quinoa Harvest Bowl',
    note: 'Avocado, crispy tofu, lime herb drizzle',
    price: 14.5,
    icon: '🥣',
    rest: 'Saffron & Sprout Kitchen',
  },
  'herb-pesto-flatbread': {
    id: 'herb-pesto-flatbread',
    name: 'Green Pesto Artisan Flatbread',
    note: 'Mozzarella, basil, roasted garlic',
    price: 12.25,
    icon: '🫓',
    rest: 'Saffron & Sprout Kitchen',
  },
  'avocado-smoothie': {
    id: 'avocado-smoothie',
    name: 'Emerald Avocado Matcha Shake',
    note: 'Oat milk • Lightly sweetened',
    price: 5.75,
    icon: '🥤',
    rest: 'Saffron & Sprout Kitchen',
  },
}

export async function getOrCreatePlatformSettings() {
  let settings = await PlatformSettings.findOne({ key: 'default' })
  if (!settings) {
    settings = await PlatformSettings.create({
      key: 'default',
      delivery: 30,
      gst: 5,
      min: 149,
      cod: 2000,
      refundHours: 24,
      refundLimit: 2,
    })
  }
  return settings
}

export async function generateNextOrderId() {
  const orders = await Order.find({}, { orderId: 1 }).lean()
  let maxNum = 1042
  for (const o of orders) {
    const num = parseInt(String(o.orderId || '').replace(/\D/g, ''), 10)
    if (!Number.isNaN(num) && num > maxNum) maxNum = num
  }
  return `BZ-${maxNum + 1}`
}

/**
 * Independently verify line items, stock, restaurant status, payment method, and totals.
 */
export async function createValidatedOrder({ body, user }) {
  const rawItems = Array.isArray(body.lineItems) ? body.lineItems : []
  if (rawItems.length === 0) {
    throw new AppError('Your cart is empty. Add items before placing an order.', 400)
  }

  const settings = await getOrCreatePlatformSettings()
  const methods = await PaymentMethod.find().lean()
  const methodMap = new Map(methods.map((m) => [m.name.toLowerCase(), m]))

  const paymentTab = body.paymentTab || 'card'
  const walletChoice = body.walletChoice || 'upi'

  let payLabel = 'Card'
  let requiredMethodName = 'cards'
  if (paymentTab === 'card') {
    payLabel = 'Card'
    requiredMethodName = 'cards'
  } else if (paymentTab === 'wallet') {
    if (walletChoice === 'upi') {
      payLabel = 'UPI'
      requiredMethodName = 'upi'
    } else {
      payLabel = 'Wallets'
      requiredMethodName = 'wallets'
    }
  } else if (paymentTab === 'cod') {
    payLabel = 'Cash on Delivery'
    requiredMethodName = 'cash on delivery'
  } else {
    throw new AppError('Unsupported payment method.', 400)
  }

  const configuredMethod = methodMap.get(requiredMethodName)
  if (configuredMethod && configuredMethod.on === false) {
    throw new AppError(`${configuredMethod.name} payments are currently disabled by Admin.`, 400)
  }

  // Validate test-mode card rules in memory only (never store card numbers or CVV)
  let methodLabel = payLabel
  if (paymentTab === 'card') {
    const digits = String(body.cardNumber || '').replace(/\D/g, '')
    if (digits.length < 12) {
      throw new AppError('Enter a valid 16-digit test card number.', 400)
    }
    if (digits.endsWith('0002')) {
      throw new AppError(
        'Test Card Declined (4000...0002 simulates a bank decline). Switch preset or use UPI.',
        400
      )
    }
    methodLabel = `Visa / Card •••• ${digits.slice(-4)}`
  } else if (paymentTab === 'wallet') {
    const handle = String(body.walletHandle || '').trim() || 'verified-wallet'
    methodLabel = `${walletChoice.toUpperCase()} (${handle.slice(0, 60)})`
  } else if (paymentTab === 'cod') {
    const note = String(body.codNote || 'Exact cash ready').trim()
    methodLabel = `Cash on Delivery (${note.slice(0, 60)})`
  }

  // First pass: determine whether order is INR catalog or sample USD cart
  const resolvedItems = []
  const restaurantNames = new Set()
  const foodDecrements = []
  let firstRestaurantDoc = null
  let hasCatalogItem = false

  for (const raw of rawItems) {
    const reqId = String(raw.itemId || raw.id || '').trim()
    const qty = parseInt(raw.qty, 10)
    if (!reqId || Number.isNaN(qty) || qty < 1 || qty > 99) {
      throw new AppError('Invalid item quantity in cart.', 400)
    }

    if (SAMPLE_CART_ITEMS[reqId]) {
      const sample = SAMPLE_CART_ITEMS[reqId]
      restaurantNames.add(sample.rest)
      resolvedItems.push({
        foodItem: null,
        itemId: sample.id,
        name: sample.name,
        price: sample.price,
        qty,
        note: sample.note,
        icon: sample.icon,
        rest: sample.rest,
      })
      continue
    }

    if (ADDON_ITEMS[reqId]) {
      // Price resolved after we know if order is INR or USD
      resolvedItems.push({
        isAddon: true,
        addon: ADDON_ITEMS[reqId],
        qty,
        rest: String(raw.rest || ''),
      })
      continue
    }

    let foodDoc = await FoodItem.findOne({ itemId: reqId })
    if (!foodDoc && mongoose.isValidObjectId(reqId)) {
      foodDoc = await FoodItem.findById(reqId)
    }
    if (!foodDoc) {
      throw new AppError(`Food item "${raw.name || reqId}" was not found.`, 404)
    }

    const restDoc = await Restaurant.findById(foodDoc.restaurant)
    if (!restDoc) {
      throw new AppError(`Restaurant for "${foodDoc.name}" no longer exists.`, 404)
    }
    if (restDoc.open === false) {
      throw new AppError(`${restDoc.name} is currently closed.`, 400)
    }
    if (foodDoc.available === false || foodDoc.out) {
      throw new AppError(`${foodDoc.name} is currently unavailable.`, 400)
    }
    if (foodDoc.qty < qty) {
      throw new AppError(`Only ${foodDoc.qty} left of ${foodDoc.name}.`, 400)
    }

    hasCatalogItem = true
    if (!firstRestaurantDoc) firstRestaurantDoc = restDoc
    restaurantNames.add(restDoc.name)

    const unitPrice = Number(foodDoc.price ?? foodDoc.priceMin ?? 0)
    resolvedItems.push({
      foodItem: foodDoc._id,
      itemId: foodDoc.itemId,
      name: foodDoc.name,
      price: unitPrice,
      qty,
      note: foodDoc.desc || restDoc.name,
      icon: raw.icon || '🍽️',
      shopId: restDoc.shopId,
      rest: restDoc.name,
    })

    foodDecrements.push({ foodId: foodDoc._id, qty })
  }

  const useInr = hasCatalogItem || resolvedItems.every((i) => !i.isAddon && Number(i.price) >= 25)
  const finalLineItems = resolvedItems.map((entry) => {
    if (!entry.isAddon) return entry
    const addon = entry.addon
    return {
      foodItem: null,
      itemId: addon.id,
      name: addon.name,
      price: useInr ? addon.inrPrice : addon.usdPrice,
      qty: entry.qty,
      note: addon.note,
      icon: addon.icon,
      rest: entry.rest || Array.from(restaurantNames)[0] || 'Saffron & Sprout Kitchen',
    }
  })

  const subtotal = +finalLineItems.reduce((sum, i) => sum + i.price * i.qty, 0).toFixed(2)
  const totalQty = finalLineItems.reduce((sum, i) => sum + i.qty, 0)

  if (useInr && Number(settings.min || 0) > 0 && subtotal < Number(settings.min)) {
    throw new AppError(
      `Minimum order subtotal is ₹${settings.min}. Add ₹${(settings.min - subtotal).toFixed(0)} more to place order.`,
      400
    )
  }

  const promoCode = String(body.promoCode || '').trim().toUpperCase()
  let discount = 0
  if (promoCode === 'BYTZO20') {
    discount = +(subtotal * 0.2).toFixed(2)
  }

  const deliverySpeed = body.deliverySpeed === 'priority' ? 'priority' : 'standard'
  let deliveryFee = 0
  if (promoCode !== 'FREEDEL') {
    const baseDelivery = useInr ? Number(settings.delivery ?? 30) : 2.99
    const priorityAdd = deliverySpeed === 'priority' ? (useInr ? 25 : 2.0) : 0
    deliveryFee = +(baseDelivery + priorityAdd).toFixed(2)
  }

  const gstRate = (Number(settings.gst ?? 5) || 5) / 100
  const gst = +(Math.max(0, subtotal - discount) * gstRate).toFixed(2)
  const tip = Math.max(0, Math.min(1000, Number(body.tip) || 0))
  const grandTotal = +(Math.max(0, subtotal - discount) + deliveryFee + gst + tip).toFixed(2)

  if (paymentTab === 'cod' && useInr && Number(settings.cod || 0) > 0 && grandTotal > Number(settings.cod)) {
    throw new AppError(
      `Cash on Delivery max limit is ₹${settings.cod}. Please choose Card or UPI.`,
      400
    )
  }

  const restNamesArr = Array.from(restaurantNames)
  const restTitle =
    restNamesArr.length === 0
      ? 'Saffron & Sprout Kitchen'
      : restNamesArr.length === 1
      ? restNamesArr[0]
      : `${restNamesArr[0]} + ${restNamesArr.length - 1} more`

  if (!firstRestaurantDoc && restNamesArr[0]) {
    firstRestaurantDoc = await Restaurant.findOne({ name: restNamesArr[0] })
  }

  // Atomically decrement stock for catalog items
  for (const dec of foodDecrements) {
    const updated = await FoodItem.findOneAndUpdate(
      { _id: dec.foodId, qty: { $gte: dec.qty }, available: true, out: false },
      { $inc: { qty: -dec.qty } },
      { new: true }
    )
    if (!updated) {
      throw new AppError('One or more items went out of stock while checking out.', 409)
    }
    if (updated.qty <= 0 && !updated.out) {
      updated.out = true
      await updated.save()
    }
  }

  const orderId = await generateNextOrderId()
  const txnId = `TXN_TEST_${Math.floor(100000 + Math.random() * 899999)}`
  const paymentStatus = paymentTab === 'cod' ? 'cod' : 'paid'
  const paymentBadge =
    paymentTab === 'cod' ? 'COD CONFIRMED (TEST MODE)' : 'PAID (TEST MODE)'

  const orderDoc = await Order.create({
    orderId,
    customer: user?._id || null,
    cust: String(body.cust || user?.name || 'Guest Customer').trim(),
    custEmail: String(user?.email || body.custEmail || '').trim().toLowerCase(),
    custPhone: String(body.custPhone || user?.phone || '').trim(),
    address: String(body.address || '').trim(),
    deliveryInstructions: String(body.deliveryInstructions || '').trim(),
    deliverySpeed,
    restaurant: firstRestaurantDoc?._id || null,
    rest: restTitle,
    items: totalQty,
    lines: finalLineItems.map((i) => `${i.name} ×${i.qty}`).join(', '),
    lineItems: finalLineItems,
    subtotal,
    deliveryFee,
    gst,
    discount,
    promoCode,
    tip,
    total: grandTotal,
    pay: payLabel,
    methodLabel,
    paymentStatus,
    paymentBadge,
    txnId,
    status: 'new',
    stageIndex: 1,
    placedAt: `Today, ${nowTime()}`,
    orderAt: Date.now(),
  })

  return orderDoc
}
