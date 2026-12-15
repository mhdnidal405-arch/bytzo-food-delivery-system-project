import bcrypt from 'bcryptjs'
import dotenv from 'dotenv'
import path from 'path'
import { fileURLToPath } from 'url'
import { BYTZO_CATEGORIES, BYTZO_SHOPS } from '../../frontend/src/data/bytzoCatalog.js'
import { connectDB } from '../config/db.js'
import Category from '../models/Category.js'
import FoodItem from '../models/FoodItem.js'
import Order from '../models/Order.js'
import PaymentMethod from '../models/PaymentMethod.js'
import PlatformSettings from '../models/PlatformSettings.js'
import Restaurant from '../models/Restaurant.js'
import Rider from '../models/Rider.js'
import User from '../models/User.js'

const CATEGORY_EMOJI = {
  Biryani: '🍛',
  'Kerala Meals': '🍽️',
  Chicken: '🍗',
  Beef: '🥩',
  Fish: '🐟',
  'Rice & Noodles': '🍜',
  'Breads & Breakfast': '🥞',
  Pizza: '🍕',
  'Burgers & Sandwiches': '🍔',
  Momos: '🥟',
  Snacks: '🍟',
  'Cakes & Desserts': '🍰',
  'Juices & Shakes': '🥤',
  'Tea & Coffee': '☕',
  'Pasta & More': '🍝',
}

const INITIAL_METHODS = [
  { name: 'UPI', meta: 'Google Pay, PhonePe, Paytm, BHIM', on: true, sortOrder: 1 },
  { name: 'Cards', meta: 'Visa, Mastercard, RuPay', on: true, sortOrder: 2 },
  { name: 'Wallets', meta: 'Paytm, Amazon Pay, PhonePe wallet', on: true, sortOrder: 3 },
  { name: 'Net Banking', meta: 'All major Indian banks', on: false, sortOrder: 4 },
  { name: 'Cash on Delivery', meta: 'Pay the delivery partner in cash', on: true, sortOrder: 5 },
]

const INITIAL_RIDERS = [
  { riderId: 'R-01', name: 'Anil Kumar', phone: '+91 90000 00001', status: 'available', order: null, seen: 'just now' },
  { riderId: 'R-02', name: 'Sajan Thomas', phone: '+91 90000 00002', status: 'available', order: null, seen: '1 min ago' },
  { riderId: 'R-03', name: 'Vishnu P', phone: '+91 90000 00003', status: 'available', order: null, seen: '3 min ago' },
  { riderId: 'R-04', name: 'Rasheed M', phone: '+91 90000 00004', status: 'offline', order: null, seen: '2 hrs ago' },
]

const EXTRA_RESTAURANTS = [
  {
    id: 31,
    name: 'Saffron & Sprout Kitchen',
    group: 'Restaurants & Hotels',
    meta: '★ 4.9 • 25–35 min • Healthy Bowls & Grill',
    note: 'Healthy bowls, artisan flatbreads & fresh shakes.',
    image: BYTZO_CATEGORIES.find((c) => c.name === 'Kerala Meals')?.image || '',
    open: true,
    items: [
      {
        id: '31-1',
        shopId: 31,
        name: 'Purple Quinoa Harvest Bowl',
        desc: 'Avocado, crispy tofu, lime herb drizzle',
        category: 'Pasta & More',
        priceMin: 349,
        priceMax: 349,
        isEstimate: false,
        diet: 'veg',
      },
      {
        id: '31-2',
        shopId: 31,
        name: 'Green Pesto Artisan Flatbread',
        desc: 'Mozzarella, basil, roasted garlic',
        category: 'Pizza',
        priceMin: 299,
        priceMax: 299,
        isEstimate: false,
        diet: 'veg',
      },
      {
        id: '31-3',
        shopId: 31,
        name: 'Emerald Avocado Matcha Shake',
        desc: 'Oat milk • Lightly sweetened',
        category: 'Juices & Shakes',
        priceMin: 149,
        priceMax: 149,
        isEstimate: false,
        diet: 'veg',
      },
    ],
  },
  {
    id: 32,
    name: 'Kerala Pot',
    group: 'Restaurants & Hotels',
    meta: '★ 4.7 • 30–40 min • Kerala Meals',
    note: 'Authentic traditional Kerala meals and curries.',
    image: BYTZO_CATEGORIES.find((c) => c.name === 'Kerala Meals')?.image || '',
    open: true,
    items: [
      {
        id: '32-1',
        shopId: 32,
        name: 'Kerala Sadya Meal',
        desc: 'Traditional festive feast on banana leaf',
        category: 'Kerala Meals',
        priceMin: 180,
        priceMax: 220,
        isEstimate: false,
        diet: 'veg',
      },
      {
        id: '32-2',
        shopId: 32,
        name: 'Kerala Fish Curry Meal',
        desc: 'Matta rice with spicy red fish curry',
        category: 'Fish',
        priceMin: 220,
        priceMax: 260,
        isEstimate: false,
        diet: 'nonveg',
      },
    ],
  },
  {
    id: 33,
    name: 'Coastal Bowl',
    group: 'Restaurants & Hotels',
    meta: '★ 4.5 • 20–30 min • Seafood',
    note: 'Fresh coastal seafood and grilled platters.',
    image: BYTZO_CATEGORIES.find((c) => c.name === 'Fish')?.image || '',
    open: false,
    items: [
      {
        id: '33-1',
        shopId: 33,
        name: 'Crispy Fish Fry',
        desc: 'Marinated coastal catch, shallow fried',
        category: 'Fish',
        priceMin: 195,
        priceMax: 240,
        isEstimate: false,
        diet: 'nonveg',
      },
    ],
  },
]

/**
 * Idempotently initialize catalog, payment methods, settings, and riders.
 * Never overwrites existing records or creates insecure production credentials.
 */
export async function ensureCatalogSeeded({ seedEnvUsers = false } = {}) {
  // 1. PlatformSettings
  await PlatformSettings.updateOne(
    { key: 'default' },
    {
      $setOnInsert: {
        key: 'default',
        delivery: 30,
        gst: 5,
        min: 149,
        cod: 2000,
        refundHours: 24,
        refundLimit: 2,
      },
    },
    { upsert: true }
  )

  // 2. PaymentMethods
  for (const m of INITIAL_METHODS) {
    await PaymentMethod.updateOne(
      { name: m.name },
      { $setOnInsert: m },
      { upsert: true }
    )
  }

  // 3. Categories (only seed if collection is empty so admin deletions stay deleted)
  const catCount = await Category.countDocuments()
  if (catCount === 0) {
    const catDocs = BYTZO_CATEGORIES.map((c) => ({
      name: c.name,
      emoji: CATEGORY_EMOJI[c.name] || '🍴',
      image: c.image || '',
      description: `${c.name} dishes from local kitchens`,
    }))
    await Category.insertMany(catDocs, { ordered: false })
  }

  const allCategories = await Category.find().lean()
  const catByName = new Map(allCategories.map((c) => [c.name, c]))

  // 4. Restaurants & FoodItems (only seed if Restaurant collection is empty)
  const restCount = await Restaurant.countDocuments()
  if (restCount === 0) {
    const catalogShops = BYTZO_SHOPS.map((s) => {
      const minP = Math.min(...s.items.map((i) => i.priceMin))
      const maxP = Math.max(...s.items.map((i) => i.priceMax || i.priceMin))
      const hasEst = s.items.some((i) => i.isEstimate)
      return {
        ...s,
        meta: `${s.group} • ₹${minP}–${maxP}${hasEst ? '*' : ''}`,
        open: true,
        approved: true,
      }
    })

    const combinedShops = [...EXTRA_RESTAURANTS, ...catalogShops]

    for (const shop of combinedShops) {
      const createdRest = await Restaurant.create({
        shopId: shop.id,
        name: shop.name,
        group: shop.group || 'Restaurants & Hotels',
        meta: shop.meta || '',
        note: shop.note || '',
        image: shop.image || '',
        open: shop.open !== false,
        approved: shop.approved !== false,
      })

      const foodDocs = (shop.items || []).map((item) => {
        const catDoc = catByName.get(item.category)
        const priceMin = item.priceMin ?? item.price ?? 100
        return {
          itemId: String(item.id),
          name: item.name,
          desc: item.desc || shop.name,
          price: priceMin,
          priceMin,
          priceMax: item.priceMax ?? priceMin,
          isEstimate: Boolean(item.isEstimate),
          category: catDoc?._id || null,
          categoryName: item.category || 'Biryani',
          restaurant: createdRest._id,
          shopId: shop.id,
          restName: shop.name,
          diet: item.diet || 'unknown',
          available: item.available !== false,
          qty: 20,
          out: item.available === false,
        }
      })

      if (foodDocs.length > 0) {
        await FoodItem.insertMany(foodDocs, { ordered: false })
      }
    }
  }

  // 5. Riders (only seed if empty)
  const riderCount = await Rider.countDocuments()
  if (riderCount === 0) {
    await Rider.insertMany(INITIAL_RIDERS, { ordered: false })
  }

  // 6. Optional env-configured initial admin/owner bootstrap (never hardcoded passwords)
  if (seedEnvUsers) {
    await seedUsersFromEnv()
  }

  // 7. Never seed fake customer orders in production
  if (
    process.env.NODE_ENV !== 'production' &&
    process.env.SEED_INCLUDE_DEMO_ORDERS === 'true'
  ) {
    const orderCount = await Order.countDocuments()
    if (orderCount === 0) {
      const saffron = await Restaurant.findOne({ name: 'Saffron & Sprout Kitchen' }).lean()
      await Order.create({
        orderId: 'BZ-1042',
        cust: 'Sample Customer',
        custEmail: '',
        custPhone: '',
        address: '42 Lavender Park, Apt 4B, Greenview',
        restaurant: saffron?._id || null,
        rest: saffron?.name || 'Saffron & Sprout Kitchen',
        items: 1,
        lines: 'Purple Quinoa Harvest Bowl ×1',
        lineItems: [
          {
            itemId: '31-1',
            name: 'Purple Quinoa Harvest Bowl',
            price: 349,
            qty: 1,
            shopId: 31,
            rest: 'Saffron & Sprout Kitchen',
          },
        ],
        subtotal: 349,
        deliveryFee: 30,
        gst: 17.45,
        discount: 0,
        tip: 0,
        total: 396.45,
        pay: 'UPI',
        methodLabel: 'UPI',
        paymentStatus: 'paid',
        paymentBadge: 'PAID (TEST MODE)',
        txnId: 'TXN_TEST_904812',
        status: 'new',
        stageIndex: 1,
        orderAt: Date.now() - 6 * 60000,
        isTestOrder: true,
      })
    }
  }
}

async function seedUsersFromEnv() {
  const adminPassword = process.env.SEED_ADMIN_PASSWORD
  if (adminPassword) {
    const adminUsername = (process.env.SEED_ADMIN_USERNAME || 'admin').trim().toLowerCase()
    const adminEmail = (process.env.SEED_ADMIN_EMAIL || 'admin@bytzo.local').trim().toLowerCase()
    const existingAdmin = await User.findOne({
      role: 'admin',
      $or: [{ username: adminUsername }, { email: adminEmail }],
    }).lean()
    if (!existingAdmin) {
      const passwordHash = await bcrypt.hash(adminPassword, 10)
      await User.create({
        name: 'Admin',
        username: adminUsername,
        email: adminEmail,
        passwordHash,
        role: 'admin',
        status: 'active',
      })
      console.log(`[Seed] Created admin user "${adminUsername}"`)
    }
  }

  const ownerPassword = process.env.SEED_OWNER_PASSWORD
  if (ownerPassword) {
    const ownerUsername = (process.env.SEED_OWNER_USERNAME || 'owner').trim().toLowerCase()
    const ownerRestName = process.env.SEED_OWNER_RESTAURANT || 'Saffron & Sprout Kitchen'
    const rest = await Restaurant.findOne({ name: ownerRestName }).lean()
    const existingOwner = await User.findOne({
      role: 'owner',
      username: ownerUsername,
    }).lean()
    if (!existingOwner && rest) {
      const passwordHash = await bcrypt.hash(ownerPassword, 10)
      await User.create({
        name: `${rest.name} Owner`,
        username: ownerUsername,
        email: `${ownerUsername}@bytzo.local`,
        passwordHash,
        role: 'owner',
        status: 'active',
        restaurant: rest._id,
        restaurantName: rest.name,
        shopId: rest.shopId,
      })
      console.log(`[Seed] Created owner user "${ownerUsername}" for "${rest.name}"`)
    }
  }
}

const isCliRun = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
if (isCliRun) {
  dotenv.config()
  connectDB(process.env.MONGODB_URI)
    .then(async () => {
      await ensureCatalogSeeded({ seedEnvUsers: true })
      const [cats, rests, foods, riders] = await Promise.all([
        Category.countDocuments(),
        Restaurant.countDocuments(),
        FoodItem.countDocuments(),
        Rider.countDocuments(),
      ])
      console.log(
        `[Seed] Complete — Categories: ${cats}, Restaurants: ${rests}, FoodItems: ${foods}, Riders: ${riders}`
      )
      process.exit(0)
    })
    .catch((err) => {
      console.error('[Seed] Failed:', err.message)
      process.exit(1)
    })
}
