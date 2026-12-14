import { BYTZO_CATEGORIES, BYTZO_SHOPS, OWNER_ACCOUNTS } from './bytzoCatalog'

export const STATUS_LABELS = {
  new: 'New',
  prep: 'Preparing',
  way: 'On the way',
  done: 'Delivered',
  cancel: 'Cancelled',
}

export const RIDER_STATUS_LABELS = {
  available: 'Available',
  delivering: 'On delivery',
  offline: 'Offline',
}

export const CATEGORY_EMOJI = {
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

export const DIET_LABELS = {
  veg: '● Veg',
  nonveg: '▲ Non-Veg',
  unknown: 'Ask shop',
}

export const TRACKING_STAGES = [
  {
    key: 'new',
    title: 'Order Placed',
    desc: 'Order received and payment verified by Bytzo.',
    eta: '28 mins',
    headline: 'Order Received by Bytzo!',
    subline: 'Waiting for restaurant kitchen to confirm your items.',
    time: '2:05 PM',
  },
  {
    key: 'confirmed',
    title: 'Confirmed by Restaurant',
    desc: 'Restaurant accepted your order.',
    eta: '24 mins',
    headline: 'Restaurant Confirmed Your Order!',
    subline: 'Your order is queued in the kitchen and assigned a prep slot.',
    time: '2:06 PM',
  },
  {
    key: 'prep',
    title: 'Preparing Your Food',
    desc: 'Chefs are freshly cooking and packing your meal.',
    eta: '16 mins',
    headline: 'Kitchen Is Preparing Your Meal',
    subline: 'Fresh ingredients are being cooked and packed in eco-containers.',
    time: '2:11 PM',
  },
  {
    key: 'way',
    title: 'Out for Delivery',
    desc: 'Delivery partner picked up your order and is heading to you.',
    eta: '7 mins',
    headline: 'Your Order Is On The Way!',
    subline: 'Your rider is on the route with your insulated delivery bag.',
    time: '2:22 PM',
  },
  {
    key: 'done',
    title: 'Delivered',
    desc: 'Order dropped off safely. Enjoy your Bytzo meal!',
    eta: 'Arrived',
    headline: 'Delivered — Enjoy Your Meal!',
    subline: 'Thank you for ordering with Bytzo. Rate your experience anytime.',
    time: '2:31 PM',
  },
]

export const AUTH_CONFIG = {
  admin: {
    user: 'admin',
    hash: 'f1bd9724462fee55fd575209add42ff53987c4f22c61557d236b6e394afcb0ba', // Bytzo@2026
    altEmail: 'admin@bytzo.demo',
    altPass: 'admin123',
    name: 'Admin',
  },
  owner: {
    user: 'owner',
    name: 'Restaurant Owner',
    hash: '018ec9b448f93bc8a5a3c82c3b784c1d0c46f4d4bfb094fc2bc4684bc96a96e4', // Owner@2026
    rest: 'Saffron & Sprout Kitchen',
    altEmail: 'owner@bytzo.demo',
    altPass: 'owner123',
    altRest: 'Copper Kitchen',
  },
  demoCustomer: {
    name: 'Demo Customer',
    email: 'customer@bytzo.com',
    phone: '9000000000',
    hash: '5f2edaef9cd3d13dd09863971c32395b6a792b43209a62a0e18d7867af9d9318', // Customer@2026
  },
  demoCustomerAlt: {
    id: 'u3',
    name: 'Aarav Rao',
    email: 'aarav@bytzo.demo',
    phone: '9876543210',
    password: 'aarav123',
    role: 'customer',
  },
  ownersList: OWNER_ACCOUNTS,
}

export const TRACKING_API_CONFIG = {
  apiBase: '',
  trackUrl: '',
  pollMs: 10000,
}

export const RF_REASONS = [
  'Order cancelled by customer',
  'Order cancelled by restaurant',
  'Wrong or missing items',
  'Food quality issue',
  'Late delivery',
  'Payment issue',
  'Other',
]

export const CX_REASONS = [
  'Customer requested cancellation',
  'Restaurant unable to fulfil',
  'Item out of stock',
  'Payment issue',
  'No delivery partner available',
  'Duplicate order',
  'Other',
]

export const INITIAL_METHODS = [
  { name: 'UPI', meta: 'Google Pay, PhonePe, Paytm, BHIM', on: true },
  { name: 'Cards', meta: 'Visa, Mastercard, RuPay', on: true },
  { name: 'Wallets', meta: 'Paytm, Amazon Pay, PhonePe wallet', on: true },
  { name: 'Net Banking', meta: 'All major Indian banks', on: false },
  { name: 'Cash on Delivery', meta: 'Pay the delivery partner in cash', on: true },
]

export const INITIAL_RIDERS = [
  { id: 'R-01', name: 'Anil Kumar', phone: '+91 90000 00001', status: 'available', order: null, seen: 'just now' },
  { id: 'R-02', name: 'Sajan Thomas', phone: '+91 90000 00002', status: 'delivering', order: 'BZ-1040', seen: '1 min ago', prog: 0.42 },
  { id: 'R-03', name: 'Vishnu P', phone: '+91 90000 00003', status: 'available', order: null, seen: '3 min ago' },
  { id: 'R-04', name: 'Rasheed M', phone: '+91 90000 00004', status: 'offline', order: null, seen: '2 hrs ago' },
]

export const INITIAL_FEES = {
  delivery: 30,
  gst: 5,
  min: 149,
  cod: 2000,
}

const now = Date.now()
export const INITIAL_ORDERS = [
  {
    id: 'BZ-1042',
    cust: 'Aarav Rao',
    custEmail: 'aarav@bytzo.demo',
    custPhone: '+1 (555) 284-9031',
    address: '42 Lavender Park, Apt 4B, Greenview',
    rest: 'Saffron & Sprout Kitchen',
    items: 3,
    lines: 'Purple Quinoa Harvest Bowl ×1, Green Pesto Artisan Flatbread ×1, Emerald Avocado Matcha Shake ×1',
    lineItems: [
      { id: 'saffron-1', name: 'Purple Quinoa Harvest Bowl', price: 349, qty: 1 },
      { id: 'saffron-2', name: 'Green Pesto Artisan Flatbread', price: 299, qty: 1 },
      { id: 'saffron-3', name: 'Emerald Avocado Matcha Shake', price: 149, qty: 1 },
    ],
    total: 649,
    status: 'new',
    pay: 'UPI',
    txnId: 'TXN_TEST_904812',
    orderAt: now - 6 * 60000,
  },
  {
    id: 'BZ-1041',
    cust: 'Meera Nair',
    rest: 'Kerala Pot',
    items: 2,
    lines: 'Kerala Meals ×2',
    total: 360,
    status: 'prep',
    pay: 'Card',
    recvAt: '11:42',
    orderAt: now - 45 * 60000,
  },
  {
    id: 'BZ-1040',
    cust: 'Joel Thomas',
    rest: 'Saffron & Sprout Kitchen',
    items: 4,
    lines: 'Chef Special Bowl ×4',
    total: 825,
    status: 'way',
    pay: 'Cash on Delivery',
    rider: 'R-02',
    recvAt: '11:20',
    orderAt: now - 100 * 60000,
  },
  {
    id: 'BZ-1039',
    cust: 'Anjana K',
    rest: 'Coastal Bowl',
    items: 1,
    lines: 'Seafood Platter ×1',
    total: 195,
    status: 'done',
    pay: 'Wallet',
    recvAt: '10:40',
    doneAt: '11:15',
    orderAt: now - 190 * 60000,
  },
  {
    id: 'BZ-1038',
    cust: 'Rahul S',
    rest: 'Kerala Pot',
    items: 2,
    lines: 'Fish Curry Meal ×2',
    total: 440,
    status: 'cancel',
    pay: 'UPI',
    orderAt: now - 260 * 60000,
  },
]

export const EXTRA_ADMIN_RESTAURANTS = [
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

export function buildInitialRestaurants() {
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

  return [...EXTRA_ADMIN_RESTAURANTS, ...catalogShops]
}

export function buildInitialCategories() {
  return BYTZO_CATEGORIES.map((c) => ({
    ...c,
    emoji: CATEGORY_EMOJI[c.name] || '🍴',
  }))
}

export const ADDON_CATALOG = {
  'mint-lemonade': {
    id: 'mint-lemonade',
    name: 'Mint Lime Fizz',
    note: 'Chilled • 350ml',
    price: 3.5,
    icon: '🍹',
  },
  'truffle-fries': {
    id: 'truffle-fries',
    name: 'Herb Garlic Fries',
    note: 'Crispy • Sea Salt',
    price: 4.75,
    icon: '🍟',
  },
  'matcha-cookie': {
    id: 'matcha-cookie',
    name: 'Matcha White Choc Cookie',
    note: 'Freshly Baked',
    price: 2.95,
    icon: '🍪',
  },
}

export const SAVED_ADDRESSES = {
  home: '42 Lavender Park, Apt 4B, Greenview',
  office: '880 Tech Hub Plaza, Floor 5, Suite 510',
  custom: '',
}

export const INITIAL_CHECKOUT_CART = [
  {
    id: 'purple-harvest-bowl',
    name: 'Purple Quinoa Harvest Bowl',
    note: 'Avocado, crispy tofu, lime herb drizzle',
    price: 14.5,
    qty: 1,
    icon: '🥣',
    rest: 'Saffron & Sprout Kitchen',
  },
  {
    id: 'herb-pesto-flatbread',
    name: 'Green Pesto Artisan Flatbread',
    note: 'Mozzarella, basil, roasted garlic',
    price: 12.25,
    qty: 1,
    icon: '🫓',
    rest: 'Saffron & Sprout Kitchen',
  },
  {
    id: 'avocado-smoothie',
    name: 'Emerald Avocado Matcha Shake',
    note: 'Oat milk • Lightly sweetened',
    price: 5.75,
    qty: 1,
    icon: '🥤',
    rest: 'Saffron & Sprout Kitchen',
  },
]
