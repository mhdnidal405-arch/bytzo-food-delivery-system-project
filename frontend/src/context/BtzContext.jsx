import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { INITIAL_CHECKOUT_CART, INITIAL_FEES, INITIAL_METHODS, STATUS_LABELS } from '../data/initialStore'
import { adminService } from '../services/adminService'
import { authService } from '../services/authService'
import { categoryService } from '../services/categoryService'
import { foodService } from '../services/foodService'
import { orderService } from '../services/orderService'
import { ownerService } from '../services/ownerService'
import { restaurantService } from '../services/restaurantService'
import { nowTime, playChime } from '../utils/helpers'

const BtzContext = createContext(null)

const CART_STORAGE_KEY = 'bz_cart_items'

function readCartStorage() {
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function writeCartStorage(cart) {
  try {
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart))
  } catch {
    // Ignore storage quota errors
  }
}

export function BtzProvider({ children }) {
  const [user, setUser] = useState(null)
  const [authLoading, setAuthLoading] = useState(true)
  const [dataLoading, setDataLoading] = useState(true)
  const [dataError, setDataError] = useState('')

  const [restaurants, setRestaurants] = useState([])
  const [categories, setCategories] = useState([])
  const [cart, setCart] = useState(() => readCartStorage())
  const [orders, setOrders] = useState([])
  const ordersRef = useRef(orders)
  useEffect(() => {
    ordersRef.current = orders
  }, [orders])

  const [riders, setRiders] = useState([])
  const [methods, setMethods] = useState(INITIAL_METHODS)
  const [fees, setFees] = useState(INITIAL_FEES)
  const [refunds, setRefunds] = useState([])
  const [refundHours, setRefundHoursState] = useState(24)
  const [refundLimit, setRefundLimit] = useState(2)
  const [stockRequests, setStockRequests] = useState([])
  const [payoutRequests, setPayoutRequests] = useState([])
  const [registeredCustomers, setRegisteredCustomers] = useState([])
  const [activeOrderId, setActiveOrderId] = useState('')

  const [notifs, setNotifs] = useState([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [soundEnabled, setSoundEnabled] = useState(true)
  const [popupAlerts, setPopupAlerts] = useState([])
  const [toastMsg, setToastMsg] = useState('')
  const toastTimerRef = useRef(null)
  const refundTimerRef = useRef(null)

  const showToast = useCallback((msg) => {
    setToastMsg(msg)
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current)
    toastTimerRef.current = setTimeout(() => setToastMsg(''), 2500)
  }, [])

  // Persist non-sensitive shopping cart in localStorage
  useEffect(() => {
    writeCartStorage(cart)
  }, [cart])

  // Derive pubInventory directly from MongoDB-backed restaurants & items
  const pubInventory = useMemo(() => {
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
          qty: item.qty ?? 20,
          out: item.out || item.available === false,
        }
      })
    })
    return pub
  }, [restaurants])

  const loadPublicCatalog = useCallback(async () => {
    setDataLoading(true)
    setDataError('')
    try {
      const [restList, catList, payConfig] = await Promise.all([
        restaurantService.getAll(),
        categoryService.getAll(),
        orderService.getPaymentConfig(),
      ])
      setRestaurants(restList)
      setCategories(catList)
      if (payConfig?.methods?.length) setMethods(payConfig.methods)
      if (payConfig?.fees) setFees(payConfig.fees)
      if (payConfig?.refundHours != null) setRefundHoursState(payConfig.refundHours)
      if (payConfig?.refundLimit != null) setRefundLimit(payConfig.refundLimit)
    } catch (err) {
      setDataError(err.message || 'Failed to load catalog data')
    } finally {
      setDataLoading(false)
    }
  }, [])

  const syncRoleData = useCallback(async (activeUser) => {
    try {
      if (activeUser?.role === 'admin') {
        const data = await adminService.getDashboard()
        setOrders(data.orders || [])
        setRiders(data.riders || [])
        if (data.methods?.length) setMethods(data.methods)
        if (data.fees) setFees(data.fees)
        if (data.refundHours != null) setRefundHoursState(data.refundHours)
        if (data.refundLimit != null) setRefundLimit(data.refundLimit)
        setRefunds(data.refunds || [])
        setStockRequests(data.stockRequests || [])
        setPayoutRequests(data.payoutRequests || [])
        setRegisteredCustomers(data.customers || [])
        setActiveOrderId((prev) => prev || data.orders?.[0]?.id || '')
      } else if (activeUser?.role === 'owner') {
        const data = await ownerService.getDashboard()
        setOrders(data.orders || [])
        setRiders(data.riders || [])
        setStockRequests(data.stockRequests || [])
        setPayoutRequests(data.payoutRequests || [])
        setRefunds([])
        setRegisteredCustomers([])
        if (data.restaurant) {
          setRestaurants((prev) => {
            const exists = prev.some((r) => r.id === data.restaurant.id)
            return exists
              ? prev.map((r) => (r.id === data.restaurant.id ? data.restaurant : r))
              : [data.restaurant, ...prev]
          })
        }
        setActiveOrderId((prev) => prev || data.orders?.[0]?.id || '')
      } else if (activeUser?.role === 'customer') {
        const [myOrders, tracked] = await Promise.all([
          orderService.getMyOrders(),
          orderService.getTrackedOrders(),
        ])
        const combined = [...myOrders]
        for (const t of tracked.orders || []) {
          if (!combined.some((o) => o.id === t.id)) combined.push(t)
        }
        combined.sort((a, b) => (b.orderAt || 0) - (a.orderAt || 0))
        setOrders(combined)
        setRiders(tracked.riders || [])
        setStockRequests([])
        setPayoutRequests([])
        setRefunds([])
        setRegisteredCustomers([])
        setActiveOrderId((prev) => prev || combined[0]?.id || '')
      } else {
        const tracked = await orderService.getTrackedOrders()
        setOrders(tracked.orders || [])
        setRiders(tracked.riders || [])
        setStockRequests([])
        setPayoutRequests([])
        setRefunds([])
        setRegisteredCustomers([])
        setActiveOrderId((prev) => prev || tracked.orders?.[0]?.id || '')
      }
    } catch (err) {
      if (err.status !== 401 && err.status !== 403) {
        showToast(err.message || 'Unable to sync latest data')
      }
    }
  }, [showToast])

  // Initial session validation & catalog bootstrap
  useEffect(() => {
    let active = true
    ;(async () => {
      try {
        const [meUser] = await Promise.all([authService.getMe(), loadPublicCatalog()])
        if (!active) return
        setUser(meUser)
        await syncRoleData(meUser)
      } finally {
        if (active) setAuthLoading(false)
      }
    })()
    return () => {
      active = false
    }
  }, [loadPublicCatalog, syncRoleData])

  // Demo visual rider progress animation (pure UI visual indicator for delivering riders)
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
  const getRegisteredCustomers = useCallback(() => registeredCustomers, [registeredCustomers])

  const login = useCallback(
    async (role, identifier, password) => {
      try {
        const data = await authService.login(role, identifier, password)
        setUser(data.user)
        await Promise.all([loadPublicCatalog(), syncRoleData(data.user)])
        return { ok: true, user: data.user }
      } catch (err) {
        return { ok: false, error: err.message || 'Sign-in failed.' }
      }
    },
    [loadPublicCatalog, syncRoleData]
  )

  const registerCustomer = useCallback(
    async ({ name, email, phone, password }) => {
      const data = await authService.registerCustomer({ name, email, phone, password })
      setUser(data.user)
      await syncRoleData(data.user)
      return data.user
    },
    [syncRoleData]
  )

  const checkCustomerExists = useCallback(async (email, phone) => {
    try {
      const res = await authService.checkCustomerExists(email, phone)
      return res.available ? null : res.message
    } catch {
      return null
    }
  }, [])

  const logout = useCallback(async () => {
    try {
      await authService.logout()
    } catch {
      // Clear local client view even if session already expired
    }
    setUser(null)
    setActiveOrderId('')
    setPopupAlerts([])
    setNotifs([])
    setUnreadCount(0)
    await syncRoleData(null)
  }, [syncRoleData])

  // Cart operations
  const getItemQty = useCallback(
    (itemId) => cart.find((c) => c.id === itemId)?.qty || 0,
    [cart]
  )

  const addToCart = useCallback(
    (item, delta = 1) => {
      if (delta > 0) {
        const shop = restaurants.find(
          (r) => String(r.id) === String(item.shopId) || r.name === (item.rest || item.restName)
        )
        if (shop && shop.open === false) {
          showToast(`${shop.name} is currently closed`)
          return
        }
        const liveItem = shop?.items?.find((i) => String(i.id) === String(item.id))
        const target = liveItem || item
        if (
          target.available === false ||
          target.out ||
          (target.qty !== undefined && Number(target.qty) <= 0)
        ) {
          showToast(`${target.name || 'This item'} is currently unavailable`)
          return
        }
      }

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
    [restaurants, showToast]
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
  const placeOrder = useCallback(
    async (orderInput) => {
      const createdOrder = await orderService.placeOrder(orderInput)
      setOrders((prev) => [createdOrder, ...prev.filter((o) => o.id !== createdOrder.id)])
      setActiveOrderId(createdOrder.id)
      pushOrderNotification(createdOrder)
      restaurantService.getAll().then(setRestaurants).catch(() => {})
      return createdOrder
    },
    [pushOrderNotification]
  )

  const simulateTestOrder = useCallback(async () => {
    try {
      const created = await adminService.simulateTestOrder()
      const flagged = { ...created, _new: true }
      setOrders((prev) => [flagged, ...prev])
      setActiveOrderId(created.id)
      pushOrderNotification(created)
      showToast(`Test order ${created.id} created`)
      return created
    } catch (err) {
      showToast(err.message || 'Failed to create test order')
      return null
    }
  }, [pushOrderNotification, showToast])

  const updateOrderStatus = useCallback(
    async (orderId, newStatus) => {
      try {
        const updated = await orderService.updateStatus(orderId, newStatus)
        setOrders((prev) => prev.map((o) => (o.id === orderId ? updated : o)))
        if (newStatus === 'done') {
          setRiders((prev) =>
            prev.map((r) => (r.order === orderId ? { ...r, status: 'available', order: null } : r))
          )
        }
        showToast(`Order ${orderId} → ${STATUS_LABELS[newStatus] || newStatus}`)
      } catch (err) {
        showToast(err.message || 'Failed to update order status')
      }
    },
    [showToast]
  )

  const assignRiderToOrder = useCallback(
    async (orderId, riderId) => {
      try {
        const res = await adminService.assignRider(orderId, riderId)
        setOrders((prev) =>
          prev.map((o) => (o.id === orderId ? { ...res.order, _ra: true } : o))
        )
        setRiders((prev) =>
          prev.map((r) => (r.id === riderId ? { ...res.rider, prog: 0.05 } : r))
        )
        showToast(`${orderId} assigned to ${res.rider.name}`)
      } catch (err) {
        showToast(err.message || 'Failed to assign rider')
      }
    },
    [showToast]
  )

  const cancelOrder = useCallback(
    async (orderId, reason, note) => {
      try {
        const updated = await orderService.cancelOrder(orderId, reason, note)
        setOrders((prev) => prev.map((o) => (o.id === orderId ? updated : o)))
        setRiders((prev) =>
          prev.map((r) => (r.order === orderId ? { ...r, status: 'available', order: null } : r))
        )
        showToast(`Order ${orderId} cancelled`)
      } catch (err) {
        showToast(err.message || 'Failed to cancel order')
      }
    },
    [showToast]
  )

  // Restaurants, Categories, Menu
  const toggleRestaurantOpen = useCallback(
    async (shopId) => {
      try {
        const updated = await restaurantService.toggleOpen(shopId)
        setRestaurants((prev) => prev.map((r) => (r.id === updated.id ? updated : r)))
        showToast(updated.open ? `${updated.name} opened` : `${updated.name} closed`)
        return { ok: true, restaurant: updated }
      } catch (err) {
        const msg = err.message || 'Failed to update restaurant status'
        showToast(msg)
        return { ok: false, error: msg }
      }
    },
    [showToast]
  )

  const addRestaurant = useCallback(
    async (payload) => {
      try {
        const created = await restaurantService.create(payload)
        await loadPublicCatalog()
        showToast(`${created.name} added`)
        return { ok: true, restaurant: created }
      } catch (err) {
        const msg = err.message || 'Failed to add restaurant'
        showToast(msg)
        return { ok: false, error: msg }
      }
    },
    [loadPublicCatalog, showToast]
  )

  const updateRestaurant = useCallback(
    async (id, payload) => {
      try {
        const updated = await restaurantService.update(id, payload)
        await loadPublicCatalog()
        showToast(`${updated.name} updated`)
        return { ok: true, restaurant: updated }
      } catch (err) {
        const msg = err.message || 'Failed to update restaurant'
        showToast(msg)
        return { ok: false, error: msg }
      }
    },
    [loadPublicCatalog, showToast]
  )

  const deleteRestaurant = useCallback(
    async (shopId) => {
      try {
        const target = restaurants.find((r) => r.id === shopId || r._id === shopId)
        await restaurantService.remove(shopId)
        await loadPublicCatalog()
        if (target) showToast(`${target.name} deleted`)
        return { ok: true }
      } catch (err) {
        const msg = err.message || 'Failed to delete restaurant'
        showToast(msg)
        return { ok: false, error: msg }
      }
    },
    [loadPublicCatalog, restaurants, showToast]
  )

  const addCategory = useCallback(
    async ({ name, emoji, image, imagePublicId, description }) => {
      if (!name?.trim()) return { ok: false, error: 'Category name is required' }
      try {
        const created = await categoryService.create({
          name: name.trim(),
          emoji: emoji || '🍴',
          image: image || '',
          imagePublicId: imagePublicId || '',
          description: description || '',
        })
        await loadPublicCatalog()
        showToast(`Category "${created.name}" added`)
        return { ok: true, category: created }
      } catch (err) {
        const msg = err.message || 'Failed to add category'
        showToast(msg)
        return { ok: false, error: msg }
      }
    },
    [loadPublicCatalog, showToast]
  )

  const updateCategory = useCallback(
    async (id, payload) => {
      try {
        const updated = await categoryService.update(id, payload)
        await loadPublicCatalog()
        showToast(`Category "${updated.name}" updated`)
        return { ok: true, category: updated }
      } catch (err) {
        const msg = err.message || 'Failed to update category'
        showToast(msg)
        return { ok: false, error: msg }
      }
    },
    [loadPublicCatalog, showToast]
  )

  const deleteCategory = useCallback(
    async (catIdentifier, catLabel) => {
      try {
        await categoryService.remove(catIdentifier)
        await loadPublicCatalog()
        showToast(`Category "${catLabel || catIdentifier}" removed`)
        return { ok: true }
      } catch (err) {
        const msg = err.message || 'Failed to delete category'
        showToast(msg)
        return { ok: false, error: msg }
      }
    },
    [loadPublicCatalog, showToast]
  )

  const addMenuItem = useCallback(
    async (payload) => {
      try {
        const created = await foodService.create({
          ...payload,
          price: Number(payload.price),
          qty: payload.qty !== undefined && payload.qty !== '' ? Number(payload.qty) : 20,
          category: payload.category || 'Biryani',
          diet: payload.diet || 'unknown',
          image: payload.image || '',
          imagePublicId: payload.imagePublicId || '',
        })
        await loadPublicCatalog()
        showToast(`${created.name} added`)
        return { ok: true, food: created }
      } catch (err) {
        const msg = err.message || 'Failed to add item'
        showToast(msg)
        return { ok: false, error: msg }
      }
    },
    [loadPublicCatalog, showToast]
  )

  const updateMenuItem = useCallback(
    async (itemId, payload) => {
      try {
        const updated = await foodService.update(itemId, payload)
        await loadPublicCatalog()
        showToast(`${updated.name} updated`)
        return { ok: true, food: updated }
      } catch (err) {
        const msg = err.message || 'Failed to update item'
        showToast(msg)
        return { ok: false, error: msg }
      }
    },
    [loadPublicCatalog, showToast]
  )

  const deleteMenuItem = useCallback(
    async (restName, itemId, itemName) => {
      try {
        await foodService.remove(itemId)
        await loadPublicCatalog()
        showToast(`${itemName || 'Item'} deleted`)
        return { ok: true }
      } catch (err) {
        const msg = err.message || 'Failed to delete item'
        showToast(msg)
        return { ok: false, error: msg }
      }
    },
    [loadPublicCatalog, showToast]
  )

  const toggleMenuItemAvailability = useCallback(
    async (restName, itemId) => {
      try {
        const updated = await foodService.toggleAvailability(itemId)
        await loadPublicCatalog()
        showToast(updated.available ? 'Item available' : 'Item hidden')
        return { ok: true, food: updated }
      } catch (err) {
        const msg = err.message || 'Failed to toggle availability'
        showToast(msg)
        return { ok: false, error: msg }
      }
    },
    [loadPublicCatalog, showToast]
  )

  // Owner stock requests & Admin approval
  const submitStockRequest = useCallback(
    async (reqData) => {
      try {
        const created = await ownerService.submitStockRequest(reqData)
        setStockRequests((prev) => [...prev, created])
        showToast('Sent to admin for approval')
      } catch (err) {
        showToast(err.message || 'Failed to submit stock request')
      }
    },
    [showToast]
  )

  const resolveStockRequest = useCallback(
    async (reqId, decision) => {
      try {
        const res = await adminService.resolveStockRequest(reqId, decision)
        setStockRequests((prev) =>
          prev.map((r) => (r.id === reqId ? res.stockRequest : r))
        )
        if (decision === 'ok') {
          await loadPublicCatalog()
          showToast('Published to customer home page')
        } else {
          showToast('Update rejected')
        }
      } catch (err) {
        showToast(err.message || 'Failed to resolve request')
      }
    },
    [loadPublicCatalog, showToast]
  )

  // Riders
  const addRider = useCallback(
    async (name, phone) => {
      try {
        const created = await adminService.addRider(name, phone)
        setRiders((prev) => [...prev, created])
        showToast(`${created.name} added`)
      } catch (err) {
        showToast(err.message || 'Failed to add rider')
      }
    },
    [showToast]
  )

  const removeRider = useCallback(
    async (riderId) => {
      try {
        const target = riders.find((r) => r.id === riderId)
        await adminService.deleteRider(riderId)
        setRiders((prev) => prev.filter((r) => r.id !== riderId))
        if (target) showToast(`${target.name} deleted`)
      } catch (err) {
        showToast(err.message || 'Failed to remove rider')
      }
    },
    [riders, showToast]
  )

  const toggleRiderOnline = useCallback(
    async (riderId, online) => {
      try {
        const updated = await adminService.toggleRiderOnline(riderId, online)
        setRiders((prev) => prev.map((r) => (r.id === riderId ? updated : r)))
        showToast(`${updated.name} is ${online ? 'online' : 'offline'}`)
      } catch (err) {
        showToast(err.message || 'Failed to update rider status')
      }
    },
    [showToast]
  )

  const completeRiderDelivery = useCallback(
    async (riderId) => {
      try {
        const res = await adminService.completeRiderDelivery(riderId)
        setRiders((prev) => prev.map((r) => (r.id === riderId ? res.rider : r)))
        if (res.order) {
          setOrders((prev) => prev.map((o) => (o.id === res.order.id ? res.order : o)))
        }
        showToast('Delivery completed')
      } catch (err) {
        showToast(err.message || 'Failed to complete delivery')
      }
    },
    [showToast]
  )

  // Payments, Fees, Refunds, Payouts
  const togglePaymentMethod = useCallback(
    async (idx) => {
      const target = methods[idx]
      if (!target) return
      try {
        const updated = await adminService.togglePaymentMethod(target._id || target.name)
        setMethods((prev) => prev.map((m, i) => (i === idx ? updated : m)))
        showToast(`${updated.name} ${updated.on ? 'enabled' : 'disabled'}`)
      } catch (err) {
        showToast(err.message || 'Failed to update payment method')
      }
    },
    [methods, showToast]
  )

  const saveFees = useCallback(
    async (nextFees) => {
      try {
        const res = await adminService.updateSettings(nextFees)
        if (res.fees) setFees(res.fees)
        showToast('Charges saved')
      } catch (err) {
        showToast(err.message || 'Failed to save charges')
      }
    },
    [showToast]
  )

  const setRefundHours = useCallback((hours) => {
    const clamped = Math.max(1, Math.min(720, parseInt(hours, 10) || 24))
    setRefundHoursState(clamped)
    if (refundTimerRef.current) clearTimeout(refundTimerRef.current)
    refundTimerRef.current = setTimeout(() => {
      adminService.updateSettings({ refundHours: clamped }).catch(() => {})
    }, 400)
  }, [])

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
    [refundHours, refundLimit, refunds]
  )

  const issueRefund = useCallback(
    async (order, reason) => {
      try {
        const res = await adminService.issueRefund(order.id, reason)
        setRefunds((prev) => [...prev, res.refund])
        setOrders((prev) => prev.map((o) => (o.id === order.id ? res.order : o)))
        showToast(`Refund of ₹${order.total} issued to ${order.cust}`)
        return true
      } catch (err) {
        showToast(err.message || 'Failed to issue refund')
        return false
      }
    },
    [showToast]
  )

  const requestPayout = useCallback(async () => {
    try {
      const res = await ownerService.requestPayout()
      setPayoutRequests((prev) => [...prev, res.payout])
      setOrders((prev) =>
        prev.map((o) =>
          (res.orderIds || []).includes(o.id) ? { ...o, payout: res.payout.id } : o
        )
      )
      showToast('Payment request sent to admin')
    } catch (err) {
      showToast(err.message || 'Failed to request payout')
    }
  }, [showToast])

  const markPayoutPaid = useCallback(
    async (payoutId) => {
      try {
        const updated = await adminService.markPayoutPaid(payoutId)
        setPayoutRequests((prev) =>
          prev.map((p) => (p.id === payoutId ? updated : p))
        )
        showToast(`Marked as paid to ${updated.rest}`)
      } catch (err) {
        showToast(err.message || 'Failed to mark payout paid')
      }
    },
    [showToast]
  )

  const refreshAll = useCallback(async () => {
    await Promise.all([loadPublicCatalog(), syncRoleData(user)])
  }, [loadPublicCatalog, syncRoleData, user])

  const value = {
    user,
    setUser,
    authLoading,
    dataLoading,
    dataError,
    refreshAll,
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
    updateRestaurant,
    deleteRestaurant,
    addCategory,
    updateCategory,
    deleteCategory,
    addMenuItem,
    updateMenuItem,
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
