export function nowTime() {
  return new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
}

export function formatFoodItem(doc) {
  if (!doc) return null
  return {
    _id: String(doc._id),
    id: doc.itemId,
    shopId: doc.shopId,
    rest: doc.restName,
    name: doc.name,
    desc: doc.desc || '',
    category: doc.categoryName,
    price: doc.price,
    priceMin: doc.priceMin,
    priceMax: doc.priceMax ?? doc.priceMin,
    isEstimate: Boolean(doc.isEstimate),
    diet: doc.diet || 'unknown',
    image: doc.image || '',
    imagePublicId: doc.imagePublicId || '',
    available: doc.available !== false,
    qty: doc.qty ?? 20,
    out: Boolean(doc.out),
  }
}

export function formatRestaurant(doc, items = []) {
  if (!doc) return null
  return {
    _id: String(doc._id),
    id: doc.shopId,
    name: doc.name,
    group: doc.group || 'Restaurants & Hotels',
    meta: doc.meta || '',
    note: doc.note || '',
    description: doc.description || '',
    image: doc.image || '',
    imagePublicId: doc.imagePublicId || '',
    address: doc.address || '',
    phone: doc.phone || '',
    open: doc.open !== false,
    approved: doc.approved !== false,
    ownerId: doc.owner ? String(doc.owner) : null,
    items: items.map(formatFoodItem),
  }
}

export function formatCategory(doc) {
  if (!doc) return null
  return {
    _id: String(doc._id),
    name: doc.name,
    emoji: doc.emoji || '🍴',
    image: doc.image || '',
    imagePublicId: doc.imagePublicId || '',
    description: doc.description || '',
  }
}

export function formatOrder(doc) {
  if (!doc) return null
  return {
    _id: String(doc._id),
    id: doc.orderId,
    customerId: doc.customer ? String(doc.customer) : null,
    cust: doc.cust,
    custEmail: doc.custEmail || '',
    custPhone: doc.custPhone || '',
    address: doc.address || '',
    deliveryInstructions: doc.deliveryInstructions || '',
    deliverySpeed: doc.deliverySpeed || 'standard',
    restaurantId: doc.restaurant ? String(doc.restaurant) : null,
    rest: doc.rest,
    items: doc.items,
    lines: doc.lines || '',
    lineItems: (doc.lineItems || []).map((li) => ({
      itemId: li.itemId,
      id: li.itemId,
      name: li.name,
      price: li.price,
      qty: li.qty,
      note: li.note || '',
      icon: li.icon || '🍽️',
      shopId: li.shopId ?? undefined,
      rest: li.rest || '',
    })),
    subtotal: doc.subtotal,
    deliveryFee: doc.deliveryFee,
    gst: doc.gst,
    discount: doc.discount,
    promoCode: doc.promoCode || '',
    tip: doc.tip,
    total: doc.total,
    pay: doc.pay,
    methodLabel: doc.methodLabel || doc.pay,
    paymentStatus: doc.paymentStatus,
    paymentBadge: doc.paymentBadge || '',
    txnId: doc.txnId || '',
    status: doc.status,
    stageIndex: doc.stageIndex ?? 1,
    rider: doc.rider || null,
    payout: doc.payout || null,
    placedAt: doc.placedAt || '',
    orderAt: doc.orderAt,
    recvAt: doc.recvAt || null,
    doneAt: doc.doneAt || null,
    cancelAt: doc.cancelAt || null,
    cancelReason: doc.cancelReason || '',
    cancelNote: doc.cancelNote || '',
    refund: doc.refund || '',
    refunded: Boolean(doc.refunded),
  }
}

export function formatRider(doc) {
  if (!doc) return null
  return {
    _id: String(doc._id),
    id: doc.riderId,
    name: doc.name,
    phone: doc.phone || '—',
    status: doc.status,
    order: doc.order || null,
    seen: doc.seen || 'just now',
    prog: doc.prog ?? undefined,
  }
}

export function formatPaymentMethod(doc) {
  if (!doc) return null
  return {
    _id: String(doc._id),
    id: String(doc._id),
    name: doc.name,
    meta: doc.meta || '',
    on: doc.on !== false,
  }
}

export function formatStockRequest(doc) {
  if (!doc) return null
  return {
    _id: String(doc._id),
    id: doc.requestId,
    rest: doc.rest,
    type: doc.type,
    name: doc.name,
    price: doc.price,
    qty: doc.qty,
    category: doc.category,
    diet: doc.diet,
    desc: doc.desc,
    image: doc.image || '',
    imagePublicId: doc.imagePublicId || '',
    st: doc.st,
    at: doc.at,
  }
}

export function formatPayout(doc) {
  if (!doc) return null
  return {
    _id: String(doc._id),
    id: doc.payoutId,
    rest: doc.rest,
    orders: doc.orders || [],
    amount: doc.amount,
    st: doc.st,
    at: doc.at,
    paidAt: doc.paidAt || null,
  }
}

export function formatRefund(doc) {
  if (!doc) return null
  return {
    _id: String(doc._id),
    id: doc.refundId,
    order: doc.order,
    cust: doc.cust,
    amt: doc.amt,
    orderAt: doc.orderAt,
    at: doc.at,
    reason: doc.reason,
    pay: doc.pay,
    n: doc.n,
  }
}
