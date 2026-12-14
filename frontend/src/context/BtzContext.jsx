import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import {
  AUTH_CONFIG,
  INITIAL_CHECKOUT_CART,
  INITIAL_FEES,
  INITIAL_METHODS,
  INITIAL_ORDERS,
  INITIAL_RIDERS,
  STATUS_LABELS,
  buildInitialCategories,
  buildInitialRestaurants,
} from '../data/initialStore'
import { nowTime, playChime, sha256 } from '../utils/helpers'

const BtzContext = createContext(null)

const STORAGE_KEYS = {
  session: 'bz_session',
  customers: 'bz_customers',
  cart: 'bz_cart_items',
  orders: 'bz_orders_v2',
  restaurants: 'bz_restaurants_v2',
  categories: 'bz_categories_v2',
  pub: 'bz_pub_v2',
  reqs: 'bz_reqs_v2',
  payouts: 'bz_payouts_v2',
  riders: 'bz_riders_v2',
  methods: 'bz_methods_v2',
  fees: 'bz_fees_v2',
  refunds: 'bz_refunds_v2',
  refundHours: 'bz_refund_hours_v2',
}

function readJson(storage, key, fallback) {
  try {
    const raw = storage.getItem(key)
    if (!raw) return fallback
    return JSON.parse(raw)
  } catch {
    return fallback
  }
}

function writeJson(storage, key, val) {
  try {
    storage.setItem(key, JSON.stringify(val))
  } catch {
    // Ignore storage quota errors
  }
}

function buildInitialPub(restaurants) {
  const pub = {}
  restaurants.forEach((r) => {
    ;(r.items || []).forEach((item) => {
      const k = `${r.name}|${item.name}`
      pub[k] = {
        id: item.id,
        rest: r.name,
        shopId: r.id,
        name: item.name,
        desc: item.desc || r.name,
        category: item.category || 'Biryani',
        price: item.priceMin ?? item.price ?? 100,
        priceMax: item.priceMax ?? item.priceMin ?? 100,
        isEstimate: Boolean(item.isEstimate),
        diet: item.diet || 'unknown',
        qty: 20,
        out: item.available === false,
      }
    })
  })
  return pub
}

export function BtzProvider({ children }) {
  const [user, setUser] = useState(() => readJson(sessionStorage, STORAGE_KEYS.session, null))

  const [restaurants, setRestaurants] = useState(() =>
    readJson(localStorage, STORAGE_KEYS.restaurants, null) || buildInitialRestaurants()
  )
  const [categories, setCategories] = useState(() =>
    readJson(localStorage, STORAGE_KEYS.categories, null) || buildInitialCategories()
  )
  const [pubInventory, setPubInventory] = useState(() => {
    const saved = readJson(localStorage, STORAGE_KEYS.pub, null)
    if (saved) return saved
    return buildInitialPub(buildInitialRestaurants())
  })

  const [cart, setCart] = useState(() => readJson(localStorage, STORAGE_KEYS.cart, []))
  const [orders, setOrders] = useState(() =>
    readJson(localStorage, STORAGE_KEYS.orders, null) || INITIAL_ORDERS
  )
  const ordersRef = useRef(orders)
  useEffect(() => {
    ordersRef.current = orders
  }, [orders])
  const [riders, setRiders] = useState(() =>
    readJson(localStorage, STORAGE_KEYS.riders, null) || INITIAL_RIDERS
  )
  const [methods, setMethods] = useState(() =>
    readJson(localStorage, STORAGE_KEYS.methods, null) || INITIAL_METHODS
  )
  const [fees, setFees] = useState(() =>
    readJson(localStorage, STORAGE_KEYS.fees, null) || INITIAL_FEES
  )
  const [refunds, setRefunds] = useState(() =>
    readJson(localStorage, STORAGE_KEYS.refunds, [])
  )
  const [refundHours, setRefundHours] = useState(() =>
    readJson(localStorage, STORAGE_KEYS.refundHours, 24)
  )
  const refundLimit = 2

  const [stockRequests, setStockRequests] = useState(() =>
    readJson(localStorage, STORAGE_KEYS.reqs, [])
  )
  const [payoutRequests, setPayoutRequests] = useState(() =>
    readJson(localStorage, STORAGE_KEYS.payouts, [])
  )

  const [activeOrderId, setActiveOrderId] = useState(() => {
    const saved = readJson(localStorage, STORAGE_KEYS.orders, null) || INITIAL_ORDERS
    return saved[0]?.id || 'BZ-1042'
  })

  const [notifs, setNotifs] = useState([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [soundEnabled, setSoundEnabled] = useState(true)
  const [popupAlerts, setPopupAlerts] = useState([])
  const [toastMsg, setToastMsg] = useState('')
  const toastTimerRef = useRef(null)

  const showToast = useCallback((msg) => {
    setToastMsg(msg)
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current)
    toastTimerRef.current = setTimeout(() => setToastMsg(''), 2500)
  }, [])

  // Persist slices to localStorage/sessionStorage
  useEffect(() => {
    if (user) {
      writeJson(sessionStorage, STORAGE_KEYS.session, user)
      if (user.role === 'admin') {
        try {
          sessionStorage.setItem('bz_admin', '1')
        } catch {}
      }
    } else {
      try {
        sessionStorage.removeItem(STORAGE_KEYS.session)
        sessionStorage.removeItem('bz_admin')
      } catch {}
    }
  }, [user])

  useEffect(() => writeJson(localStorage, STORAGE_KEYS.restaurants, restaurants), [restaurants])
  useEffect(() => writeJson(localStorage, STORAGE_KEYS.categories, categories), [categories])
  useEffect(() => writeJson(localStorage, STORAGE_KEYS.pub, pubInventory), [pubInventory])
  useEffect(() => writeJson(localStorage, STORAGE_KEYS.cart, cart), [cart])
  useEffect(() => writeJson(localStorage, STORAGE_KEYS.orders, orders), [orders])
  useEffect(() => writeJson(localStorage, STORAGE_KEYS.riders, riders), [riders])
  useEffect(() => writeJson(localStorage, STORAGE_KEYS.methods, methods), [methods])
  useEffect(() => writeJson(localStorage, STORAGE_KEYS.fees, fees), [fees])
  useEffect(() => writeJson(localStorage, STORAGE_KEYS.refunds, refunds), [refunds])
  useEffect(() => writeJson(localStorage, STORAGE_KEYS.refundHours, refundHours), [refundHours])
  useEffect(() => writeJson(localStorage, STORAGE_KEYS.reqs, stockRequests), [stockRequests])
  useEffect(() => writeJson(localStorage, STORAGE_KEYS.payouts, payoutRequests), [payoutRequests])

  // Demo live rider movement every 1.2s
  useEffect(() => {
    const id = setInterval(() => {
      setRiders((prev) =>
        prev.map((r) => {
          if (r.status === 'delivering') {
            return { ...r, prog: Math.min(1, (r.prog == null ? 0 : r.prog) + 0.012) }
          }
          if (r.prog != null) {
            const copy = { ...r }
            delete copy.prog
            return copy
          }
          return r
        })
      )
    }, 1000)
    return () => clearInterval(id)
  }, [])

  // Authentication
  const getRegisteredCustomers = useCallback(() => {
    return readJson(localStorage, STORAGE_KEYS.customers, [])
  }, [])

  const login = useCallback(
    async (role, identifier, password) => {
      const u = String(identifier || '').trim()
      const p = String(password || '')
      if (!u || !p) {
        return {
          ok: false,
          error:
            role === 'customer'
              ? 'Enter your email or phone and your password.'
              : 'Enter your username and password.',
        }
      }
      const h = await sha256(p)

      if (role === 'admin') {
        if (
          (u.toLowerCase() === AUTH_CONFIG.admin.user && h === AUTH_CONFIG.admin.hash) ||
          (u.toLowerCase() === AUTH_CONFIG.admin.altEmail && p === AUTH_CONFIG.admin.altPass)
        ) {
          const nextUser = { role: 'admin', name: 'Admin', email: 'admin@bytzo.demo', at: Date.now() }
          setUser(nextUser)
          return { ok: true, user: nextUser }
        }
        return { ok: false, error: 'Incorrect username or password.' }
      }

      if (role === 'owner') {
        if (u.toLowerCase() === AUTH_CONFIG.owner.user && h === AUTH_CONFIG.owner.hash) {
          const nextUser = {
            role: 'owner',
            name: AUTH_CONFIG.owner.name,
            rest: AUTH_CONFIG.owner.rest,
            at: Date.now(),
          }
          setUser(nextUser)
          return { ok: true, user: nextUser }
        }
        if (u.toLowerCase() === AUTH_CONFIG.owner.altEmail && p === AUTH_CONFIG.owner.altPass) {
          const nextUser = {
            role: 'owner',
            name: 'Copper Kitchen Owner',
            rest: AUTH_CONFIG.owner.altRest,
            email: AUTH_CONFIG.owner.altEmail,
            at: Date.now(),
          }
          setUser(nextUser)
          return { ok: true, user: nextUser }
        }
        const matchedOwner = AUTH_CONFIG.ownersList.find(
          (x) => x.u === u.toLowerCase() && x.h === h
        )
        if (matchedOwner) {
          const nextUser = {
            role: 'owner',
            name: `${matchedOwner.r} Owner`,
            rest: matchedOwner.r,
            at: Date.now(),
          }
          setUser(nextUser)
          return { ok: true, user: nextUser }
        }
        return { ok: false, error: 'Incorrect username or password.' }
      }

      // Customer role
      const idLower = u.toLowerCase()
      const digits = idLower.replace(/\D/g, '').slice(-10)
      if (
        (idLower === AUTH_CONFIG.demoCustomerAlt.email ||
          digits === AUTH_CONFIG.demoCustomerAlt.phone) &&
        p === AUTH_CONFIG.demoCustomerAlt.password
      ) {
        const nextUser = {
          role: 'customer',
          name: AUTH_CONFIG.demoCustomerAlt.name,
          email: AUTH_CONFIG.demoCustomerAlt.email,
          phone: AUTH_CONFIG.demoCustomerAlt.phone,
          at: Date.now(),
        }
        setUser(nextUser)
        return { ok: true, user: nextUser }
      }

      const customers = [AUTH_CONFIG.demoCustomer, ...getRegisteredCustomers()]
      const matched = customers.find(
        (x) => (idLower.includes('@') ? x.email === idLower : x.phone === digits) && x.hash === h
      )
      if (matched) {
        const nextUser = {
          role: 'customer',
          name: matched.name,
          email: matched.email || '',
          phone: matched.phone || '',
          at: Date.now(),
        }
        setUser(nextUser)
        return { ok: true, user: nextUser }
      }

      return { ok: false, error: 'We couldn’t find an account with those details.' }
    },
    [getRegisteredCustomers]
  )

  const registerCustomer = useCallback(
    async ({ name, email, phone, password }) => {
      const hash = await sha256(password)
      const list = getRegisteredCustomers()
      const next = [...list, { name, email, phone, hash, at: Date.now() }]
      writeJson(localStorage, STORAGE_KEYS.customers, next)
      const nextUser = { role: 'customer', name, email, phone, at: Date.now() }
      setUser(nextUser)
      return nextUser
    },
    [getRegisteredCustomers]
  )

  const checkCustomerExists = useCallback(
    (email, phone) => {
      const all = [AUTH_CONFIG.demoCustomer, AUTH_CONFIG.demoCustomerAlt, ...getRegisteredCustomers()]
      if (all.some((x) => x.email === email)) return 'An account with this email already exists. Try signing in.'
      if (all.some((x) => x.phone === phone)) return 'An account with this number already exists. Try signing in.'
      return null
    },
    [getRegisteredCustomers]
  )

  const logout = useCallback(() => {
    setUser(null)
    setPopupAlerts([])
  }, [])

  // Cart operations
  const getItemQty = useCallback(
    (itemId) => cart.find((c) => c.id === itemId)?.qty || 0,
    [cart]
  )

  const addToCart = useCallback(
    (item, delta = 1) => {
      setCart((prev) => {
        const existing = prev.find((c) => c.id === item.id)
        if (existing) {
          const nextQty = existing.qty + delta
          if (nextQty <= 0) return prev.filter((c) => c.id !== item.id)
          return prev.map((c) => (c.id === item.id ? { ...c, qty: nextQty } : c))
        }
        if (delta <= 0) return prev
        const price = item.price ?? item.priceMin ?? 0
        return [
          ...prev,
          {
            id: item.id,
            name: item.name,
            note: item.note || item.desc || item.restName || item.rest || 'Freshly prepared',
            price,
            qty: delta,
            icon: item.icon || '🍽️',
            shopId: item.shopId,
            rest: item.rest || item.restName,
          },
        ]
      })
    },
    []
  )

  const updateCartQty = useCallback((id, delta) => {
    setCart((prev) =>
      prev
        .map((item) => (item.id === id ? { ...item, qty: item.qty + delta } : item))
        .filter((item) => item.qty > 0)
    )
  }, [])

  const clearCart = useCallback(() => setCart([]), [])

  const loadSampleCheckoutCart = useCallback(() => {
    setCart(INITIAL_CHECKOUT_CART.map((x) => ({ ...x })))
    showToast('Sample cart loaded')
  }, [showToast])

  const cartCount = useMemo(() => cart.reduce((sum, i) => sum + i.qty, 0), [cart])
  const cartSubtotal = useMemo(() => cart.reduce((sum, i) => sum + i.price * i.qty, 0), [cart])

  // Notifications
  const pushOrderNotification = useCallback(
    (order) => {
      const notif = {
        id: order.id,
        cust: order.cust,
        rest: order.rest,
        total: order.total,
        items: order.items,
        pay: order.pay,
        time: nowTime(),
        read: false,
      }
      setNotifs((prev) => [notif, ...prev].slice(0, 12))
      setUnreadCount((c) => c + 1)
      setPopupAlerts((prev) => [...prev.slice(-2), notif])
      playChime(soundEnabled)
    },
    [soundEnabled]
  )

  const dismissPopupAlert = useCallback((id) => {
    setPopupAlerts((prev) => prev.filter((a) => a.id !== id))
  }, [])

  const markAllNotificationsRead = useCallback(() => {
    setNotifs((prev) => prev.map((n) => ({ ...n, read: true })))
    setUnreadCount(0)
  }, [])

  const clearNotifications = useCallback(() => {
    setNotifs([])
    setUnreadCount(0)
  }, [])

  // Orders
  const nextOrderId = useCallback((list) => {
    const maxNum = Math.max(
      1042,
      ...list.map((o) => parseInt(String(o.id).replace(/\D/g, ''), 10) || 0)
    )
    return `BZ-${maxNum + 1}`
  }, [])

  const placeOrder = useCallback(
    (orderInput) => {
      const currentOrders = ordersRef.current || []
      const id = nextOrderId(currentOrders)
      const createdOrder = {
        id,
        cust: orderInput.cust || 'Guest Customer',
        custEmail: orderInput.custEmail || '',
        custPhone: orderInput.custPhone || '',
        address: orderInput.address || '',
        rest: orderInput.rest || 'Saffron & Sprout Kitchen',
        items: orderInput.items || 1,
        lines: orderInput.lines || '',
        lineItems: orderInput.lineItems || [],
        total: Math.round(Number(orderInput.total || 0) * 100) / 100,
        status: 'new',
        pay: orderInput.pay || 'Card',
        methodLabel: orderInput.methodLabel || orderInput.pay || 'Card',
        paymentBadge: orderInput.paymentBadge || 'PAID (TEST MODE)',
        txnId: orderInput.txnId || `TXN_TEST_${Math.floor(100000 + Math.random() * 899999)}`,
        placedAt: `Today, ${nowTime()}`,
        orderAt: Date.now(),
        stageIndex: 1,
        _new: true,
      }
      const nextOrders = [createdOrder, ...currentOrders]
      ordersRef.current = nextOrders
      setOrders(nextOrders)

      // Update inventory counts if matching pub items exist
      if (orderInput.lineItems?.length) {
        setPubInventory((prev) => {
          const next = { ...prev }
          orderInput.lineItems.forEach((li) => {
            const key = `${li.rest || orderInput.rest || ''}|${li.name}`
            if (next[key]) {
              const newQty = Math.max(0, next[key].qty - li.qty)
              next[key] = { ...next[key], qty: newQty, out: newQty <= 0 ? true : next[key].out }
            }
          })
          return next
        })
      }

      setActiveOrderId(createdOrder.id)
      pushOrderNotification(createdOrder)
      return createdOrder
    },
    [nextOrderId, pushOrderNotification]
  )

  const simulateTestOrder = useCallback(() => {
    const NAMES = ['Aarav Rao', 'Meera Nair', 'Joel Thomas', 'Anjana K', 'Rahul S', 'Fathima B', 'Nikhil P', 'Sneha M']
    const PAYS = ['UPI', 'Card', 'Wallet', 'Cash on Delivery']
    const openRests = restaurants.filter((r) => r.open)
    const rest = openRests[Math.floor(Math.random() * openRests.length)] || restaurants[0]
    const itemsList = (rest?.items || []).filter((i) => i.available !== false)
    const count = 1 + Math.floor(Math.random() * 3)
    let total = 0
    const chosen = []
    for (let i = 0; i < count; i++) {
      const m = itemsList.length ? itemsList[Math.floor(Math.random() * itemsList.length)] : null
      const p = m ? m.priceMin : 150 + Math.floor(Math.random() * 200)
      total += p
      if (m) chosen.push(m.name)
    }
    total += fees.delivery
    return placeOrder({
      cust: NAMES[Math.floor(Math.random() * NAMES.length)],
      rest: rest?.name || 'Saffron & Sprout Kitchen',
      items: count,
      lines: chosen.join(', ') || `${count} items`,
      total,
      pay: PAYS[Math.floor(Math.random() * PAYS.length)],
    })
  }, [fees.delivery, placeOrder, restaurants])

  const updateOrderStatus = useCallback(
    (orderId, newStatus) => {
      setOrders((prev) =>
        prev.map((o) => {
          if (o.id !== orderId || o.status === 'cancel' || o.status === newStatus) return o
          const updated = { ...o, status: newStatus }
          if (newStatus === 'prep' && !updated.recvAt) updated.recvAt = nowTime()
          if (newStatus === 'done') updated.doneAt = nowTime()
          else if (newStatus !== 'done') updated.doneAt = null
          if (newStatus === 'done') updated.stageIndex = 4
          else if (newStatus === 'way') updated.stageIndex = 3
          else if (newStatus === 'prep') updated.stageIndex = 2
          return updated
        })
      )

      if (newStatus === 'done') {
        setRiders((prev) =>
          prev.map((r) => (r.order === orderId ? { ...r, status: 'available', order: null } : r))
        )
      }
      showToast(`Order ${orderId} → ${STATUS_LABELS[newStatus] || newStatus}`)
    },
    [showToast]
  )

  const assignRiderToOrder = useCallback(
    (orderId, riderId) => {
      const rider = riders.find((r) => r.id === riderId)
      if (!rider) return
      setOrders((prev) =>
        prev.map((o) =>
          o.id === orderId
            ? { ...o, rider: riderId, status: 'way', recvAt: o.recvAt || nowTime(), stageIndex: 3, _ra: true }
            : o
        )
      )
      setRiders((prev) =>
        prev.map((r) =>
          r.id === riderId ? { ...r, order: orderId, status: 'delivering', prog: 0.05 } : r
        )
      )
      showToast(`${orderId} assigned to ${rider.name}`)
    },
    [riders, showToast]
  )

  const cancelOrder = useCallback(
    (orderId, reason, note) => {
      const target = orders.find((o) => o.id === orderId)
      if (!target || target.status === 'cancel' || target.status === 'done') return
      const isCod = /cash|cod/i.test(target.pay)
      setOrders((prev) =>
        prev.map((o) =>
          o.id === orderId
            ? {
                ...o,
                status: 'cancel',
                cancelAt: nowTime(),
                cancelReason: reason,
                cancelNote: note,
                refund: isCod ? 'None (COD)' : `Refund of ₹${o.total} pending`,
              }
            : o
        )
      )
      if (target.rider) {
        setRiders((prev) =>
          prev.map((r) =>
            r.id === target.rider && r.order === orderId ? { ...r, status: 'available', order: null } : r
          )
        )
      }
      showToast(`Order ${orderId} cancelled`)
    },
    [orders, showToast]
  )

  // Restaurants & Categories & Menu Management
  const toggleRestaurantOpen = useCallback(
    (shopId) => {
      setRestaurants((prev) =>
        prev.map((r) => {
          if (r.id !== shopId) return r
          const nextOpen = !r.open
          showToast(nextOpen ? `${r.name} opened` : `${r.name} closed`)
          return { ...r, open: nextOpen }
        })
      )
    },
    [showToast]
  )

  const addRestaurant = useCallback(
    ({ name, cuisine, note }) => {
      const id = Math.max(33, ...restaurants.map((r) => Number(r.id) || 0)) + 1
      const newRest = {
        id,
        name,
        group: 'Restaurants & Hotels',
        meta: `New • ${cuisine || 'Cuisine not set'}`,
        note: note || `${cuisine || 'Fresh dishes'}`,
        open: true,
        approved: true,
        items: [],
      }
      setRestaurants((prev) => [...prev, newRest])
      showToast('Restaurant added')
    },
    [restaurants, showToast]
  )

  const deleteRestaurant = useCallback(
    (shopId) => {
      const target = restaurants.find((r) => r.id === shopId)
      setRestaurants((prev) => prev.filter((r) => r.id !== shopId))
      if (target) showToast(`${target.name} deleted`)
    },
    [restaurants, showToast]
  )

  const addCategory = useCallback(
    ({ name, emoji }) => {
      if (!name.trim()) return
      if (categories.some((c) => c.name.toLowerCase() === name.trim().toLowerCase())) {
        showToast('Category already exists')
        return
      }
      setCategories((prev) => [...prev, { name: name.trim(), emoji: emoji || '🍴', image: '' }])
      showToast(`Category "${name.trim()}" added`)
    },
    [categories, showToast]
  )

  const deleteCategory = useCallback(
    (catName) => {
      setCategories((prev) => prev.filter((c) => c.name !== catName))
      showToast(`Category "${catName}" removed`)
    },
    [showToast]
  )

  const addMenuItem = useCallback(
    ({ restName, name, desc, price, category, diet }) => {
      setRestaurants((prev) =>
        prev.map((r) => {
          if (r.name !== restName) return r
          const newId = `${r.id}-${Date.now().toString().slice(-5)}`
          const newItem = {
            id: newId,
            shopId: r.id,
            name,
            desc: desc || r.name,
            category: category || 'Biryani',
            priceMin: Number(price),
            priceMax: Number(price),
            isEstimate: false,
            diet: diet || 'unknown',
            available: true,
          }
          return { ...r, items: [...(r.items || []), newItem] }
        })
      )
      setPubInventory((prev) => ({
        ...prev,
        [`${restName}|${name}`]: {
          id: `${Date.now()}`,
          rest: restName,
          name,
          desc: desc || restName,
          category: category || 'Biryani',
          price: Number(price),
          qty: 20,
          out: false,
        },
      }))
      showToast('Item added')
    },
    [showToast]
  )

  const deleteMenuItem = useCallback(
    (restName, itemId, itemName) => {
      setRestaurants((prev) =>
        prev.map((r) =>
          r.name === restName
            ? { ...r, items: (r.items || []).filter((i) => i.id !== itemId) }
            : r
        )
      )
      setPubInventory((prev) => {
        const copy = { ...prev }
        delete copy[`${restName}|${itemName}`]
        return copy
      })
      showToast(`${itemName} deleted`)
    },
    [showToast]
  )

  const toggleMenuItemAvailability = useCallback(
    (restName, itemId, itemName) => {
      let nowAvailable = true
      setRestaurants((prev) =>
        prev.map((r) => {
          if (r.name !== restName) return r
          return {
            ...r,
            items: (r.items || []).map((i) => {
              if (i.id !== itemId) return i
              nowAvailable = i.available === false
              return { ...i, available: nowAvailable }
            }),
          }
        })
      )
      setPubInventory((prev) => {
        const k = `${restName}|${itemName}`
        if (!prev[k]) return prev
        return { ...prev, [k]: { ...prev[k], out: !nowAvailable } }
      })
      showToast(nowAvailable ? 'Item available' : 'Item hidden')
    },
    [showToast]
  )

  // Owner stock requests & Admin approval
  const submitStockRequest = useCallback(
    (reqData) => {
      const newReq = {
        id: `R${Date.now()}`,
        st: 'pending',
        at: nowTime(),
        ...reqData,
      }
      setStockRequests((prev) => [...prev, newReq])
      showToast('Sent to admin for approval')
    },
    [showToast]
  )

  const resolveStockRequest = useCallback(
    (reqId, decision) => {
      const target = stockRequests.find((r) => r.id === reqId)
      if (!target) return
      setStockRequests((prev) => prev.map((r) => (r.id === reqId ? { ...r, st: decision } : r)))

      if (decision === 'ok') {
        const key = `${target.rest}|${target.name}`
        if (target.type === 'add') {
          addMenuItem({
            restName: target.rest,
            name: target.name,
            desc: target.rest,
            price: target.price,
            category: target.category || 'Biryani',
          })
          setPubInventory((prev) => ({
            ...prev,
            [key]: {
              ...(prev[key] || {}),
              rest: target.rest,
              name: target.name,
              price: target.price,
              qty: target.qty,
              out: false,
            },
          }))
        } else {
          setPubInventory((prev) => {
            const cur = prev[key] || { rest: target.rest, name: target.name, price: 150, qty: 20, out: false }
            let updated = { ...cur }
            if (target.type === 'qty') updated.qty = target.qty
            if (target.type === 'out') updated.out = true
            if (target.type === 'in') {
              updated.out = false
              if (!updated.qty) updated.qty = target.qty || 10
            }
            return { ...prev, [key]: updated }
          })
          setRestaurants((prev) =>
            prev.map((r) => {
              if (r.name !== target.rest) return r
              return {
                ...r,
                items: (r.items || []).map((it) => {
                  if (it.name !== target.name) return it
                  if (target.type === 'out') return { ...it, available: false }
                  if (target.type === 'in') return { ...it, available: true }
                  if (target.type === 'qty') return { ...it, available: target.qty > 0 }
                  return it
                }),
              }
            })
          )
        }
        showToast('Published to customer home page')
      } else {
        showToast('Update rejected')
      }
    },
    [addMenuItem, showToast, stockRequests]
  )

  // Riders
  const addRider = useCallback(
    (name, phone) => {
      const id = `R-${String(Date.now()).slice(-5)}`
      setRiders((prev) => [
        ...prev,
        { id, name, phone: phone || '—', status: 'available', order: null, seen: 'just now' },
      ])
      showToast(`${name} added`)
    },
    [showToast]
  )

  const removeRider = useCallback(
    (riderId) => {
      const target = riders.find((r) => r.id === riderId)
      setRiders((prev) => prev.filter((r) => r.id !== riderId))
      if (target) showToast(`${target.name} deleted`)
    },
    [riders, showToast]
  )

  const toggleRiderOnline = useCallback(
    (riderId, online) => {
      const target = riders.find((r) => r.id === riderId)
      setRiders((prev) =>
        prev.map((r) => (r.id === riderId ? { ...r, status: online ? 'available' : 'offline' } : r))
      )
      if (target) showToast(`${target.name} is ${online ? 'online' : 'offline'}`)
    },
    [riders, showToast]
  )

  const completeRiderDelivery = useCallback(
    (riderId) => {
      const rider = riders.find((r) => r.id === riderId)
      if (!rider) return
      const ordId = rider.order
      if (ordId) {
        setOrders((prev) =>
          prev.map((o) => (o.id === ordId ? { ...o, status: 'done', doneAt: nowTime(), stageIndex: 4 } : o))
        )
      }
      setRiders((prev) =>
        prev.map((r) => (r.id === riderId ? { ...r, status: 'available', order: null } : r))
      )
      showToast('Delivery completed')
    },
    [riders, showToast]
  )

  // Payments, Fees, Refunds, Payouts
  const togglePaymentMethod = useCallback(
    (idx) => {
      setMethods((prev) =>
        prev.map((m, i) => {
          if (i !== idx) return m
          const nextOn = !m.on
          showToast(`${m.name} ${nextOn ? 'enabled' : 'disabled'}`)
          return { ...m, on: nextOn }
        })
      )
    },
    [showToast]
  )

  const saveFees = useCallback(
    (nextFees) => {
      setFees(nextFees)
      showToast('Charges saved')
    },
    [showToast]
  )

  const getRefundEligibility = useCallback(
    (order) => {
      const used = refunds.filter((r) => r.cust === order.cust).length
      if (used >= refundLimit) {
        return { ok: false, msg: `Limit reached (${used}/${refundLimit})`, used }
      }
      if (!order.orderAt) return { ok: false, msg: 'No order time on record', used }
      if (Date.now() - order.orderAt > refundHours * 3600000) {
        return { ok: false, msg: `Ordered over ${refundHours}h ago`, used }
      }
      return { ok: true, used }
    },
    [refundHours, refunds]
  )

  const issueRefund = useCallback(
    (order, reason) => {
      const check = getRefundEligibility(order)
      if (!check.ok) {
        showToast(check.msg)
        return false
      }
      const n = check.used + 1
      const record = {
        id: `RF-${1001 + refunds.length}`,
        order: order.id,
        cust: order.cust,
        amt: order.total,
        orderAt: order.orderAt,
        at: Date.now(),
        reason,
        pay: order.pay,
        n,
      }
      setRefunds((prev) => [...prev, record])
      setOrders((prev) =>
        prev.map((o) =>
          o.id === order.id
            ? { ...o, refunded: true, refund: `Refunded ₹${o.total} at ${nowTime()}` }
            : o
        )
      )
      showToast(`Refund of ₹${order.total} issued to ${order.cust}`)
      return true
    },
    [getRefundEligibility, refunds.length, showToast]
  )

  const requestPayout = useCallback(
    (restName) => {
      const dueOrders = orders.filter(
        (o) => o.rest === restName && o.status === 'done' && !o.payout
      )
      if (!dueOrders.length) return
      const payoutId = `P${Date.now()}`
      const amount = dueOrders.reduce((acc, o) => acc + o.total, 0)
      setOrders((prev) =>
        prev.map((o) =>
          dueOrders.some((d) => d.id === o.id) ? { ...o, payout: payoutId } : o
        )
      )
      setPayoutRequests((prev) => [
        ...prev,
        {
          id: payoutId,
          rest: restName,
          orders: dueOrders.map((o) => o.id),
          amount,
          st: 'pending',
          at: nowTime(),
        },
      ])
      showToast('Payment request sent to admin')
    },
    [orders, showToast]
  )

  const markPayoutPaid = useCallback(
    (payoutId) => {
      const target = payoutRequests.find((p) => p.id === payoutId)
      setPayoutRequests((prev) =>
        prev.map((p) => (p.id === payoutId ? { ...p, st: 'paid', paidAt: nowTime() } : p))
      )
      if (target) showToast(`Marked as paid to ${target.rest}`)
    },
    [payoutRequests, showToast]
  )

  const value = {
    user,
    setUser,
    login,
    registerCustomer,
    checkCustomerExists,
    getRegisteredCustomers,
    logout,
    restaurants,
    categories,
    pubInventory,
    cart,
    cartCount,
    cartSubtotal,
    getItemQty,
    addToCart,
    updateCartQty,
    clearCart,
    loadSampleCheckoutCart,
    orders,
    activeOrderId,
    setActiveOrderId,
    placeOrder,
    simulateTestOrder,
    updateOrderStatus,
    assignRiderToOrder,
    cancelOrder,
    riders,
    addRider,
    removeRider,
    toggleRiderOnline,
    completeRiderDelivery,
    methods,
    togglePaymentMethod,
    fees,
    saveFees,
    refunds,
    refundLimit,
    refundHours,
    setRefundHours,
    getRefundEligibility,
    issueRefund,
    stockRequests,
    submitStockRequest,
    resolveStockRequest,
    payoutRequests,
    requestPayout,
    markPayoutPaid,
    toggleRestaurantOpen,
    addRestaurant,
    deleteRestaurant,
    addCategory,
    deleteCategory,
    addMenuItem,
    deleteMenuItem,
    toggleMenuItemAvailability,
    notifs,
    unreadCount,
    soundEnabled,
    setSoundEnabled,
    popupAlerts,
    dismissPopupAlert,
    markAllNotificationsRead,
    clearNotifications,
    toastMsg,
    showToast,
  }

  return <BtzContext.Provider value={value}>{children}</BtzContext.Provider>
}

export function useBtz() {
  const ctx = useContext(BtzContext)
  if (!ctx) throw new Error('useBtz must be used within BtzProvider')
  return ctx
}
