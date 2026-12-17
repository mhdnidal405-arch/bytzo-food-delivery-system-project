import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import FoodImageUpload from '../../components/FoodImageUpload'
import { LogoutModal, LogoutOverlay, PortalLogo } from '../../components/PortalShared'
import { useBtz } from '../../context/BtzContext'
import { uploadService } from '../../services/uploadService'
import {
  CX_REASONS,
  DIET_LABELS,
  RF_REASONS,
  RIDER_STATUS_LABELS,
  STATUS_LABELS,
  TRACKING_API_CONFIG,
} from '../../data/initialStore'
import {
  ageText,
  fmtDateTime,
  getInitials,
  moneyInr,
  payKey,
  priceRangeText,
} from '../../utils/helpers'

const TABS = {
  Orders: [
    'Manage Bytzo Orders',
    'Review incoming orders, update their status and keep deliveries moving.',
  ],
  Restaurants: [
    'Manage Restaurants',
    'Open or close restaurants and see how each one is rated.',
  ],
  Categories: [
    'Manage Food Categories',
    'Organise cuisine categories shown in the customer browsing carousel.',
  ],
  Menu: [
    'Manage Menu Items',
    'Add dishes and switch items on or off in the customer app.',
  ],
  Delivery: [
    'Delivery Partners',
    'Assign orders to riders and follow them live on the tracking map.',
  ],
  Payments: [
    'Payment Methods',
    'Control which payment methods are offered at checkout. All amounts are in Indian rupees (₹).',
  ],
  Customers: [
    'Customers',
    'Customer records built from current orders and registered accounts.',
  ],
  Requests: [
    'Owner Requests',
    'Approve stock and menu updates from owners. Approved changes go live on the customer home page.',
  ],
  Payouts: [
    'Owner Payouts',
    'Restaurant owners request their pending payments here. Mark each one as paid once you have paid the restaurant.',
  ],
}

const TAB_ROUTES = {
  Orders: '/admin/orders',
  Restaurants: '/admin/restaurants',
  Categories: '/admin/categories',
  Menu: '/admin/foods',
  Delivery: '/admin/delivery',
  Payments: '/admin/payments',
  Customers: '/admin/customers',
  Requests: '/admin/requests',
  Payouts: '/admin/payouts',
}

const UPD_KEYS = ['prep', 'way', 'done']
const UPD_COL = {
  new: '#8b5cf6',
  prep: '#f59e0b',
  way: '#3b82f6',
  done: '#22c55e',
  cancel: '#ef4444',
}

const ROUTE = [
  [90, 310],
  [90, 215],
  [235, 215],
  [235, 120],
  [430, 120],
  [430, 60],
]
const HUBS = [
  [165, 335],
  [320, 300],
  [500, 265],
  [540, 170],
]

function routePos(t) {
  let L = 0
  for (let i = 1; i < ROUTE.length; i++) {
    L += Math.hypot(ROUTE[i][0] - ROUTE[i - 1][0], ROUTE[i][1] - ROUTE[i - 1][1])
  }
  let d = t * L
  for (let i = 1; i < ROUTE.length; i++) {
    const a = ROUTE[i - 1]
    const b = ROUTE[i]
    const s = Math.hypot(b[0] - a[0], b[1] - a[1])
    if (d <= s || i === ROUTE.length - 1) {
      const k = Math.min(1, d / (s || 1))
      return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, i]
    }
    d -= s
  }
  return [ROUTE[0][0], ROUTE[0][1], 1]
}

function trailPts(t) {
  const p = routePos(t)
  return ROUTE.slice(0, p[2])
    .map((q) => q.join(','))
    .concat([`${p[0].toFixed(1)},${p[1].toFixed(1)}`])
    .join(' ')
}

function OrderStatusIcon({ status }) {
  if (status === 'new') {
    return (
      <svg viewBox="0 0 24 24">
        <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
        <path d="M13.7 21a2 2 0 0 1-3.4 0" />
      </svg>
    )
  }
  if (status === 'prep') {
    return (
      <svg viewBox="0 0 24 24">
        <path className="stm s1" d="M8 8c-1.2-1.4 1.2-2.6 0-4" />
        <path className="stm s2" d="M12 8c-1.2-1.4 1.2-2.6 0-4" />
        <path className="stm s3" d="M16 8c-1.2-1.4 1.2-2.6 0-4" />
        <g className="pot">
          <path d="M4 11h16v5a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4z" />
          <path d="M2 11h2M20 11h2" />
        </g>
      </svg>
    )
  }
  if (status === 'way') {
    return (
      <svg className="rd" viewBox="0 0 24 24">
        <circle cx="5.5" cy="17" r="3" />
        <circle cx="18.5" cy="17" r="3" />
        <path d="M8.5 17H14l2.5-8H20" />
        <path d="M14 9h-3" />
      </svg>
    )
  }
  if (status === 'done') {
    return (
      <svg viewBox="0 0 24 24">
        <circle className="cc" cx="12" cy="12" r="9" />
        <path className="ck" d="M7.5 12.5l3 3 6-6.5" />
      </svg>
    )
  }
  return (
    <svg viewBox="0 0 24 24">
      <circle cx="12" cy="12" r="9" />
      <path d="M9 9l6 6M15 9l-6 6" />
    </svg>
  )
}

function LiveMonitorCanvas() {
  const canvasRef = useRef(null)
  const [playing, setPlaying] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia
      ? !window.matchMedia('(prefers-reduced-motion:reduce)').matches
      : true
  )
  const playingRef = useRef(playing)

  useEffect(() => {
    playingRef.current = playing
  }, [playing])

  useEffect(() => {
    const cv = canvasRef.current
    if (!cv) return
    const cx = cv.getContext('2d')
    if (!cx) return

    const W = 600
    const H = 338
    const T = 12
    const F = '"Plus Jakarta Sans",system-ui,sans-serif'
    const pts = [
      [60, 84],
      [60, 150],
      [220, 150],
      [220, 72],
      [380, 72],
      [380, 164],
      [540, 164],
    ]
    const seg = []
    let total = 0
    for (let i = 1; i < pts.length; i++) {
      const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])
      seg.push(l)
      total += l
    }

    let t = 0
    let last = performance.now()
    let rafId = 0

    const ease = (x) => (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2)

    const pathTo = (L) => {
      cx.beginPath()
      cx.moveTo(pts[0][0], pts[0][1])
      let rem = L
      for (let i = 1; i < pts.length; i++) {
        const s = seg[i - 1]
        if (rem >= s) {
          cx.lineTo(pts[i][0], pts[i][1])
          rem -= s
        } else {
          const k = rem / s
          cx.lineTo(
            pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * k,
            pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * k
          )
          rem = 0
          break
        }
      }
    }

    const posAt = (L) => {
      let rem = L
      for (let i = 1; i < pts.length; i++) {
        const s = seg[i - 1]
        if (rem <= s) {
          const k = rem / s
          return [
            pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * k,
            pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * k,
          ]
        }
        rem -= s
      }
      return pts[pts.length - 1]
    }

    const draw = () => {
      const c = t % T
      const u = c < 2 ? 0 : c < 10 ? ease((c - 2) / 8) : 1
      const stage = c < 2 ? 1 : c < 10 ? 2 : 3
      const g = cx.createLinearGradient(0, 0, W, H)
      g.addColorStop(0, '#1d0f45')
      g.addColorStop(1, '#34197a')
      cx.fillStyle = g
      cx.fillRect(0, 0, W, H)

      cx.strokeStyle = 'rgba(255,255,255,.06)'
      cx.lineWidth = 1
      cx.beginPath()
      for (let x = 0; x <= W; x += 40) {
        cx.moveTo(x + 0.5, 0)
        cx.lineTo(x + 0.5, 214)
      }
      for (let y = 0; y <= 214; y += 40) {
        cx.moveTo(0, y + 0.5)
        cx.lineTo(W, y + 0.5)
      }
      cx.stroke()

      cx.fillStyle = 'rgba(255,255,255,.55)'
      cx.font = '700 11px ' + F
      cx.textBaseline = 'alphabetic'
      if ('letterSpacing' in cx) cx.letterSpacing = '1.5px'
      cx.fillText('LIVE ORDER MONITOR', 20, 30)
      if ('letterSpacing' in cx) cx.letterSpacing = '0px'

      cx.lineCap = 'round'
      cx.lineJoin = 'round'
      cx.lineWidth = 5
      cx.strokeStyle = 'rgba(255,255,255,.14)'
      cx.setLineDash([2, 10])
      pathTo(total)
      cx.stroke()
      cx.setLineDash([])

      const L = total * u
      cx.lineWidth = 5
      cx.strokeStyle = '#84e22b'
      cx.shadowColor = 'rgba(132,226,43,.6)'
      cx.shadowBlur = 12
      if (L > 0) {
        pathTo(L)
        cx.stroke()
      }
      cx.shadowBlur = 0

      const a = pts[0]
      const b = pts[pts.length - 1]
      cx.fillStyle = '#fff'
      cx.beginPath()
      cx.arc(b[0], b[1], 11, 0, 7)
      cx.fill()
      cx.fillStyle = '#6d28d9'
      cx.beginPath()
      cx.arc(b[0], b[1], 5, 0, 7)
      cx.fill()

      cx.fillStyle = '#84e22b'
      cx.beginPath()
      cx.arc(a[0], a[1], 11, 0, 7)
      cx.fill()
      cx.fillStyle = '#173300'
      cx.fillRect(a[0] - 4, a[1] - 4, 8, 8)

      const p = posAt(L)
      const pulse = (t * 1.2) % 1
      if (stage === 2) {
        cx.strokeStyle = `rgba(132,226,43,${0.5 * (1 - pulse)})`
        cx.lineWidth = 2
        cx.beginPath()
        cx.arc(p[0], p[1], 10 + pulse * 16, 0, 7)
        cx.stroke()
      }
      cx.fillStyle = '#fff'
      cx.beginPath()
      cx.arc(p[0], p[1], 9, 0, 7)
      cx.fill()
      cx.fillStyle = '#84e22b'
      cx.beginPath()
      cx.arc(p[0], p[1], 5.5, 0, 7)
      cx.fill()

      cx.fillStyle = '#fff'
      cx.beginPath()
      if (cx.roundRect) {
        cx.roundRect(16, 214, 568, 108, 16)
      } else {
        cx.rect(16, 214, 568, 108)
      }
      cx.fill()

      const title = [
        '',
        'BZ-1042 · Preparing',
        'BZ-1042 · On the way',
        'BZ-1042 · Delivered',
      ][stage]
      const sub = [
        '',
        'Kerala Pot · Aarav Rao · ₹649',
        'Rider: Sajan Thomas · UPI',
        'Closed · payment received',
      ][stage]

      cx.fillStyle = '#1b1530'
      cx.font = '800 22px ' + F
      cx.fillText(title, 36, 246)
      cx.fillStyle = '#6b6784'
      cx.font = '500 14px ' + F
      cx.fillText(sub, 36, 267)

      const eta = stage === 3 ? 0 : Math.max(1, Math.ceil(18 - u * 14))
      cx.textAlign = 'right'
      cx.fillStyle = '#6d28d9'
      cx.font = '800 30px ' + F
      cx.fillText(stage === 3 ? '✓' : String(eta), 540, 250)
      cx.fillStyle = '#6b6784'
      cx.font = '600 12px ' + F
      cx.fillText(stage === 3 ? 'Closed' : 'min ETA', 564, 268)
      cx.textAlign = 'left'

      const labels = ['New', 'Preparing', 'On the way', 'Delivered']
      const x0 = 48
      const x1 = 552
      cx.strokeStyle = '#e6e1f2'
      cx.lineWidth = 3
      cx.beginPath()
      cx.moveTo(x0, 292)
      cx.lineTo(x1, 292)
      cx.stroke()

      cx.strokeStyle = '#6d28d9'
      cx.beginPath()
      cx.moveTo(x0, 292)
      cx.lineTo(x0 + ((x1 - x0) * (stage - 1 + (stage === 2 ? u : 0))) / 3, 292)
      cx.stroke()

      labels.forEach((s, i) => {
        const x = x0 + ((x1 - x0) * i) / 3
        const on = i <= stage
        cx.fillStyle = on ? '#6d28d9' : '#e6e1f2'
        cx.beginPath()
        cx.arc(x, 292, 6, 0, 7)
        cx.fill()
        cx.fillStyle = on ? '#1b1530' : '#9a96b0'
        cx.font = '600 11px ' + F
        cx.textAlign = i === 0 ? 'left' : i === 3 ? 'right' : 'center'
        cx.fillText(s, i === 0 ? x - 6 : i === 3 ? x + 6 : x, 313)
      })
      cx.textAlign = 'left'
    }

    const loop = (now) => {
      if (playingRef.current) {
        t += Math.min((now - last) / 1000, 0.1)
      }
      last = now
      draw()
      rafId = requestAnimationFrame(loop)
    }

    rafId = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(rafId)
  }, [])

  return (
    <div className="vid">
      <canvas
        ref={canvasRef}
        id="aiv"
        width={600}
        height={338}
        role="img"
        aria-label="Live order monitor showing an order moving from new to delivered"
      />
      <button
        className="pp"
        type="button"
        aria-label={playing ? 'Pause video' : 'Play video'}
        onClick={() => setPlaying((p) => !p)}
      >
        {playing ? '❚❚' : '▶'}
      </button>
    </div>
  )
}

function CancelOrderModal({ order, onClose, onConfirm }) {
  const [reason, setReason] = useState('')
  const [note, setNote] = useState('')
  const [err, setErr] = useState(false)

  if (!order) return null
  const isCod = /cash|cod/i.test(order.pay)

  return (
    <div
      className="cx-ov"
      onClick={(e) => e.target === e.currentTarget && onClose()}
      onKeyDown={(e) => e.key === 'Escape' && onClose()}
    >
      <div className="cx-box" role="dialog" aria-modal="true" aria-labelledby="cxT">
        <h3 id="cxT">Cancel order {order.id}?</h3>
        <p>This can&apos;t be undone. The order will be marked cancelled for the customer and your team.</p>
        <div className="cx-sum">
          <span>
            <b>{order.cust}</b>
            <br />
            <small style={{ color: 'var(--muted)' }}>
              {order.rest} · {order.items} items
            </small>
          </span>
          <span style={{ textAlign: 'right' }}>
            <b>{moneyInr(order.total)}</b>
            <br />
            <small style={{ color: 'var(--muted)' }}>{order.pay}</small>
          </span>
        </div>

        <label htmlFor="cxR">Reason for cancellation</label>
        <select
          id="cxR"
          value={reason}
          onChange={(e) => {
            setReason(e.target.value)
            setErr(false)
          }}
          autoFocus
        >
          <option value="">Select a reason</option>
          {CX_REASONS.map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </select>
        {err && (
          <div className="cx-err" style={{ display: 'block' }}>
            Please choose a reason.
          </div>
        )}

        <label htmlFor="cxN">Note (optional)</label>
        <textarea
          id="cxN"
          maxLength={200}
          placeholder="Add details for your records"
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />

        <div className="cx-note">
          {isCod
            ? 'Cash on delivery: no refund is needed.'
            : `A refund of ${moneyInr(order.total)} will be queued for the customer.`}
          {order.rider ? ' The assigned rider will be freed up.' : ''}
        </div>

        <div className="cx-acts">
          <button className="btn ghost" type="button" onClick={onClose}>
            Keep order
          </button>
          <button
            className="btn"
            type="button"
            style={{ background: 'var(--bad)' }}
            onClick={() => {
              if (!reason) {
                setErr(true)
                return
              }
              onConfirm(order.id, reason, note.trim())
            }}
          >
            Cancel order
          </button>
        </div>
      </div>
    </div>
  )
}

function RefundModal({ order, usedCount, refundLimit, onClose, onConfirm }) {
  const [reason, setReason] = useState('')
  const [err, setErr] = useState(false)

  if (!order) return null

  return (
    <div
      className="cx-ov"
      onClick={(e) => e.target === e.currentTarget && onClose()}
      onKeyDown={(e) => e.key === 'Escape' && onClose()}
    >
      <div className="cx-box" role="dialog" aria-modal="true" aria-labelledby="rfT">
        <h3 id="rfT">Refund order {order.id}?</h3>
        <p>The amount goes back to the customer&apos;s original payment method.</p>
        <div className="cx-sum">
          <span>
            <b>{order.cust}</b>
            <br />
            <small style={{ color: 'var(--muted)' }}>
              Ordered {fmtDateTime(order.orderAt)} · {order.rest}
            </small>
          </span>
          <span style={{ textAlign: 'right' }}>
            <b>{moneyInr(order.total)}</b>
            <br />
            <small style={{ color: 'var(--muted)' }}>{order.pay}</small>
          </span>
        </div>

        <label htmlFor="rfR">Reason for refund</label>
        <select
          id="rfR"
          value={reason}
          onChange={(e) => {
            setReason(e.target.value)
            setErr(false)
          }}
          autoFocus
        >
          <option value="">Select a reason</option>
          {RF_REASONS.map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </select>
        {err && (
          <div className="cx-err" style={{ display: 'block' }}>
            Please choose a reason.
          </div>
        )}

        <div className="cx-note">
          This will be refund {usedCount + 1} of {refundLimit} for {order.cust}.
          {usedCount + 1 >= refundLimit
            ? ' No more refunds will be possible for this customer.'
            : ''}
        </div>

        <div className="cx-acts">
          <button className="btn ghost" type="button" onClick={onClose}>
            Not now
          </button>
          <button
            className="btn"
            type="button"
            onClick={() => {
              if (!reason) {
                setErr(true)
                return
              }
              onConfirm(order, reason)
            }}
          >
            Issue refund
          </button>
        </div>
      </div>
    </div>
  )
}

const RESTAURANT_GROUPS = [
  'Restaurants & Hotels',
  'Bakeries & Cafes',
  'Fast Food & Street',
  'Juice & Dessert Bars',
  'Cloud Kitchens',
]

function ConfirmDeleteModal({ target, busy, onClose, onConfirm }) {
  if (!target) return null
  return (
    <div
      className="cx-ov"
      onClick={(e) => !busy && e.target === e.currentTarget && onClose()}
      onKeyDown={(e) => !busy && e.key === 'Escape' && onClose()}
    >
      <div className="cx-box" role="dialog" aria-modal="true" aria-labelledby="delConfT">
        <h3 id="delConfT">{target.title}</h3>
        <p>{target.message}</p>
        {target.warning && <div className="cx-note">{target.warning}</div>}
        <div className="cx-acts">
          <button className="btn ghost" type="button" disabled={busy} onClick={onClose}>
            Cancel
          </button>
          <button
            className="btn"
            type="button"
            disabled={busy}
            style={{ background: 'var(--bad)' }}
            onClick={onConfirm}
          >
            {busy ? 'Deleting…' : target.confirmLabel || 'Delete'}
          </button>
        </div>
      </div>
    </div>
  )
}

export default function AdminDashboard({ initialTab = 'Orders' }) {
  const navigate = useNavigate()
  const {
    user,
    logout,
    getRegisteredCustomers,
    restaurants,
    categories,
    orders,
    riders,
    methods,
    fees,
    refunds,
    refundLimit,
    refundHours,
    setRefundHours,
    getRefundEligibility,
    issueRefund,
    stockRequests,
    resolveStockRequest,
    payoutRequests,
    markPayoutPaid,
    updateOrderStatus,
    assignRiderToOrder,
    cancelOrder,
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
    addRider,
    removeRider,
    toggleRiderOnline,
    completeRiderDelivery,
    togglePaymentMethod,
    saveFees,
    notifs,
    unreadCount,
    soundEnabled,
    setSoundEnabled,
    popupAlerts,
    dismissPopupAlert,
    markAllNotificationsRead,
    clearNotifications,
    showToast,
  } = useBtz()

  const tab = TABS[initialTab] ? initialTab : 'Orders'
  const [filter, setFilter] = useState('all')
  const [scrolled, setScrolled] = useState(false)
  const [notifOpen, setNotifOpen] = useState(false)
  const [ringBell, setRingBell] = useState(false)
  const [logoutModalOpen, setLogoutModalOpen] = useState(false)
  const [loggingOut, setLoggingOut] = useState(false)

  // Orders interactions
  const [confirmDeliverId, setConfirmDeliverId] = useState(null)
  const [cancelTarget, setCancelTarget] = useState(null)
  const [prevStatusIdxMap, setPrevStatusIdxMap] = useState({})

  // Shared delete confirmation modal & two-tap fallback for riders
  const [delKey, setDelKey] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleteBusy, setDeleteBusy] = useState(false)

  // Restaurants search, filter, add & edit
  const [restSearch, setRestSearch] = useState('')
  const [restStatusFilter, setRestStatusFilter] = useState('all')
  const [restGroupFilter, setRestGroupFilter] = useState('all')
  const [newRestName, setNewRestName] = useState('')
  const [newRestGroup, setNewRestGroup] = useState('Restaurants & Hotels')
  const [newRestCuisine, setNewRestCuisine] = useState('')
  const [newRestDesc, setNewRestDesc] = useState('')
  const [newRestAddress, setNewRestAddress] = useState('')
  const [newRestPhone, setNewRestPhone] = useState('')
  const [newRestOpen, setNewRestOpen] = useState(true)
  const [newRestImage, setNewRestImage] = useState('')
  const [newRestPublicId, setNewRestPublicId] = useState('')
  const [newRestFile, setNewRestFile] = useState(null)
  const [restFormErr, setRestFormErr] = useState('')
  const [restSubmitting, setRestSubmitting] = useState(false)
  const [editRest, setEditRest] = useState(null)
  const [editRestFile, setEditRestFile] = useState(null)
  const [editRestErr, setEditRestErr] = useState('')
  const [editRestBusy, setEditRestBusy] = useState(false)

  // Categories search, add & edit
  const [catSearch, setCatSearch] = useState('')
  const [newCatName, setNewCatName] = useState('')
  const [newCatEmoji, setNewCatEmoji] = useState('🍽️')
  const [newCatDesc, setNewCatDesc] = useState('')
  const [newCatImage, setNewCatImage] = useState('')
  const [newCatPublicId, setNewCatPublicId] = useState('')
  const [newCatFile, setNewCatFile] = useState(null)
  const [catFormErr, setCatFormErr] = useState('')
  const [catSubmitting, setCatSubmitting] = useState(false)
  const [editCat, setEditCat] = useState(null)
  const [editCatFile, setEditCatFile] = useState(null)
  const [editCatErr, setEditCatErr] = useState('')
  const [editCatBusy, setEditCatBusy] = useState(false)

  // Menu search, filters, add & edit
  const [menuRest, setMenuRest] = useState('all')
  const [menuCatFilter, setMenuCatFilter] = useState('all')
  const [menuStatusFilter, setMenuStatusFilter] = useState('all')
  const [menuSearch, setMenuSearch] = useState('')
  const [menuFormRest, setMenuFormRest] = useState(restaurants[0]?.name || '')
  const [menuFormCat, setMenuFormCat] = useState(categories[0]?.name || 'Biryani')
  const [menuFormName, setMenuFormName] = useState('')
  const [menuFormDesc, setMenuFormDesc] = useState('')
  const [menuFormPrice, setMenuFormPrice] = useState('')
  const [menuFormQty, setMenuFormQty] = useState('20')
  const [menuFormDiet, setMenuFormDiet] = useState('veg')
  const [menuFormAvailable, setMenuFormAvailable] = useState(true)
  const [menuFormImage, setMenuFormImage] = useState('')
  const [menuFormPublicId, setMenuFormPublicId] = useState('')
  const [menuFormFile, setMenuFormFile] = useState(null)
  const [menuFormErr, setMenuFormErr] = useState('')
  const [menuSubmitting, setMenuSubmitting] = useState(false)
  const [editFood, setEditFood] = useState(null)
  const [editFoodFile, setEditFoodFile] = useState(null)
  const [editFoodErr, setEditFoodErr] = useState('')
  const [editFoodBusy, setEditFoodBusy] = useState(false)

  // Delivery form & selected rider
  const [selRider, setSelRider] = useState(() => riders[0]?.id || '')
  const [riderName, setRiderName] = useState('')
  const [riderPhone, setRiderPhone] = useState('')

  // Payments fees & refund modal
  const [feeForm, setFeeForm] = useState(() => ({
    delivery: fees.delivery,
    gst: fees.gst,
    min: fees.min,
    cod: fees.cod,
  }))
  const [refundTarget, setRefundTarget] = useState(null)

  const effectiveMenuFormRest = useMemo(() => {
    if (menuFormRest && restaurants.some((r) => r.name === menuFormRest)) return menuFormRest
    return restaurants[0]?.name || ''
  }, [menuFormRest, restaurants])

  const effectiveMenuFormCat = useMemo(() => {
    if (menuFormCat && categories.some((c) => c.name === menuFormCat)) return menuFormCat
    return categories[0]?.name || ''
  }, [menuFormCat, categories])

  const effectiveSelRider = selRider || riders[0]?.id || ''

  const prepareImageForSubmit = async (pendingFile, existingUrl, existingPublicId, folder) => {
    if (!pendingFile) {
      return {
        image: existingUrl || '',
        imagePublicId: existingUrl ? existingPublicId || '' : '',
        uploadedPublicId: '',
      }
    }
    const uploaded = await uploadService.uploadImage(pendingFile, folder)
    return {
      image: uploaded.imageUrl,
      imagePublicId: uploaded.publicId,
      uploadedPublicId: uploaded.publicId,
    }
  }

  const cleanupFailedUpload = async (uploadedPublicId) => {
    if (!uploadedPublicId) return
    await uploadService.deleteImage(uploadedPublicId).catch(() => {})
  }

  useEffect(() => {
    setFeeForm({
      delivery: fees.delivery,
      gst: fees.gst,
      min: fees.min,
      cod: fees.cod,
    })
  }, [fees])

  const navRef = useRef(null)
  const indRef = useRef(null)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  // Trigger bell animation when unread increases
  const prevUnreadRef = useRef(unreadCount)
  useEffect(() => {
    if (unreadCount > prevUnreadRef.current) {
      setRingBell(true)
      const t = setTimeout(() => setRingBell(false), 2200)
      prevUnreadRef.current = unreadCount
      return () => clearTimeout(t)
    }
    prevUnreadRef.current = unreadCount
  }, [unreadCount])

  // Sliding nav indicator
  const moveInd = () => {
    const nav = navRef.current
    const ind = indRef.current
    if (!nav || !ind) return
    const activeBtn = nav.querySelector('[aria-current="page"]')
    if (!activeBtn) return
    ind.style.width = `${activeBtn.offsetWidth}px`
    ind.style.height = `${activeBtn.offsetHeight}px`
    ind.style.transform = `translate(${activeBtn.offsetLeft}px,${activeBtn.offsetTop}px)`
    requestAnimationFrame(() => ind.classList.add('ready'))
  }

  useLayoutEffect(() => {
    moveInd()
  }, [tab])

  useEffect(() => {
    window.addEventListener('resize', moveInd)
    if (document.fonts?.ready) document.fonts.ready.then(moveInd)
    return () => window.removeEventListener('resize', moveInd)
  }, [])

  const switchTab = (nextTab) => {
    setDelKey(null)
    if (TAB_ROUTES[nextTab]) navigate(TAB_ROUTES[nextTab])
  }

  const handleConfirmLogout = async () => {
    setLogoutModalOpen(false)
    setLoggingOut(true)
    await logout()
    setLoggingOut(false)
    showToast('You have been logged out.')
    navigate('/login#admin', { replace: true })
  }

  // Stats
  const stats = useMemo(() => {
    const countBy = (s) => orders.filter((o) => o.status === s).length
    const rev = orders
      .filter((o) => o.status !== 'cancel')
      .reduce((acc, o) => acc + Number(o.total || 0), 0)
    return [
      { dot: '✓', label: 'Revenue today', val: moneyInr(rev), cls: 'done' },
      { dot: '2', label: 'New orders', val: countBy('new'), cls: 'on' },
      { dot: '3', label: 'In progress', val: countBy('prep') + countBy('way'), cls: '' },
      { dot: '4', label: 'Delivered', val: countBy('done'), cls: '' },
    ]
  }, [orders])

  const cxCount = useMemo(
    () => orders.filter((o) => o.status === 'cancel').length,
    [orders]
  )

  const filteredOrders = useMemo(
    () =>
      orders.filter((o) =>
        filter === 'all' ? o.status !== 'cancel' : o.status === filter
      ),
    [orders, filter]
  )

  // Menu flattened with restaurant info
  const allMenuEntries = useMemo(() => {
    const entries = []
    restaurants.forEach((r) => {
      ;(r.items || []).forEach((it) => {
        entries.push({ ...it, restName: r.name })
      })
    })
    return entries
  }, [restaurants])

  const restaurantNamesWithMenu = useMemo(() => {
    const set = new Set(allMenuEntries.map((m) => m.restName))
    return Array.from(set)
  }, [allMenuEntries])

  const categoryCounts = useMemo(() => {
    const map = {}
    allMenuEntries.forEach((m) => {
      const cat = m.category || 'Other'
      map[cat] = (map[cat] || 0) + 1
    })
    return map
  }, [allMenuEntries])

  const restaurantGroups = useMemo(() => {
    const set = new Set([...RESTAURANT_GROUPS, ...restaurants.map((r) => r.group).filter(Boolean)])
    return Array.from(set)
  }, [restaurants])

  const filteredRestaurants = useMemo(() => {
    const q = restSearch.trim().toLowerCase()
    return restaurants.filter((r) => {
      if (restStatusFilter === 'open' && r.open === false) return false
      if (restStatusFilter === 'closed' && r.open !== false) return false
      if (restGroupFilter !== 'all' && r.group !== restGroupFilter) return false
      if (q) {
        const hit =
          (r.name || '').toLowerCase().includes(q) ||
          (r.description || '').toLowerCase().includes(q) ||
          (r.note || '').toLowerCase().includes(q) ||
          (r.meta || '').toLowerCase().includes(q) ||
          (r.address || '').toLowerCase().includes(q) ||
          (r.phone || '').toLowerCase().includes(q) ||
          (r.group || '').toLowerCase().includes(q)
        if (!hit) return false
      }
      return true
    })
  }, [restaurants, restSearch, restStatusFilter, restGroupFilter])

  const filteredCategories = useMemo(() => {
    const q = catSearch.trim().toLowerCase()
    if (!q) return categories
    return categories.filter(
      (c) =>
        (c.name || '').toLowerCase().includes(q) ||
        (c.description || '').toLowerCase().includes(q)
    )
  }, [categories, catSearch])

  const filteredMenuEntries = useMemo(() => {
    const q = menuSearch.trim().toLowerCase()
    return allMenuEntries.filter((m) => {
      if (menuRest !== 'all' && m.restName !== menuRest) return false
      if (menuCatFilter !== 'all' && m.category !== menuCatFilter) return false
      if (menuStatusFilter === 'available' && (m.available === false || m.out)) return false
      if (menuStatusFilter === 'unavailable' && m.available !== false && !m.out) return false
      if (menuStatusFilter === 'veg' && m.diet !== 'veg') return false
      if (menuStatusFilter === 'nonveg' && m.diet !== 'nonveg') return false
      if (q) {
        const hit =
          (m.name || '').toLowerCase().includes(q) ||
          (m.desc || '').toLowerCase().includes(q) ||
          (m.category || '').toLowerCase().includes(q) ||
          (m.restName || '').toLowerCase().includes(q)
        if (!hit) return false
      }
      return true
    })
  }, [allMenuEntries, menuRest, menuCatFilter, menuStatusFilter, menuSearch])

  const filteredRestaurantNamesWithMenu = useMemo(() => {
    const set = new Set(filteredMenuEntries.map((m) => m.restName))
    return Array.from(set)
  }, [filteredMenuEntries])

  // Revenue breakdown
  const revenueSummary = useMemo(() => {
    const live = orders.filter((o) => o.status !== 'cancel')
    const gross = live.reduce((acc, o) => acc + Number(o.total || 0), 0)
    const refAmt = refunds.reduce((acc, r) => acc + Number(r.amt || 0), 0)
    const net = gross - refAmt
    const map = {}
    methods.forEach((m) => {
      map[m.name] = { amt: 0, n: 0, on: m.on }
    })
    live.forEach((o) => {
      const k = payKey(o.pay)
      if (!map[k]) map[k] = { amt: 0, n: 0, on: true }
      map[k].amt += Number(o.total || 0)
      map[k].n += 1
    })
    const rows = Object.entries(map).sort((a, b) => b[1].amt - a[1].amt)
    return { liveCount: live.length, gross, refAmt, net, rows }
  }, [orders, refunds, methods])

  const eligibleRefundOrders = useMemo(
    () =>
      orders
        .filter(
          (o) =>
            (o.status === 'cancel' || o.status === 'done') &&
            !/cash|cod/i.test(o.pay) &&
            !o.refunded
        )
        .sort((a, b) => (b.orderAt || 0) - (a.orderAt || 0)),
    [orders]
  )

  const customerSummaries = useMemo(() => {
    const seen = {}
    orders.forEach((o) => {
      const key = o.cust || 'Guest'
      if (!seen[key]) {
        seen[key] = {
          name: key,
          n: 0,
          t: 0,
          email: o.custEmail || '',
          phone: o.custPhone || '',
        }
      }
      seen[key].n += 1
      seen[key].t += Number(o.total || 0)
      if (!seen[key].email && o.custEmail) seen[key].email = o.custEmail
      if (!seen[key].phone && o.custPhone) seen[key].phone = o.custPhone
    })
    return Object.values(seen)
  }, [orders])

  const registeredCustomers = useMemo(() => getRegisteredCustomers(), [getRegisteredCustomers])

  const activeSelRider =
    riders.find((r) => r.id === effectiveSelRider) ||
    riders[0] || { id: '', name: 'No rider selected', status: 'available' }

  const freeOrdersForAssign = useMemo(
    () => orders.filter((o) => !o.rider && (o.status === 'new' || o.status === 'prep')),
    [orders]
  )

  const availableRiders = useMemo(
    () => riders.filter((r) => r.status === 'available'),
    [riders]
  )

  const handleStatusPillClick = (order, nextStatus) => {
    if (order.status === 'cancel' || order.status === nextStatus) return
    setPrevStatusIdxMap((m) => ({
      ...m,
      [order.id]: UPD_KEYS.indexOf(order.status),
    }))
    updateOrderStatus(order.id, nextStatus)
  }

  const handleTwoTapDelete = (key, onDelete) => {
    if (delKey !== key) {
      setDelKey(key)
      showToast('Tap again to delete')
      return
    }
    setDelKey(null)
    onDelete()
  }

  const [title, subtitle] = TABS[tab] || TABS.Orders

  return (
    <div className="bz-portal-scope">
      <div className="bgfx" aria-hidden="true">
        <span className="blob b1" />
        <span className="blob b2" />
        <span className="blob b3" />
        <span className="fd">🍔</span>
        <span className="fd">🍕</span>
        <span className="fd">🍜</span>
        <span className="fd">🥗</span>
        <span className="fd">🍩</span>
        <span className="fd">🛵</span>
      </div>

      <header className={scrolled ? 'scrolled' : ''}>
        <div className="wrap">
          <div className="bar">
            <Link to="/" style={{ textDecoration: 'none' }} title="Customer Homepage">
              <PortalLogo />
            </Link>
            <span className="tag">ADMIN</span>

            <nav ref={navRef} id="nav" aria-label="Admin sections">
              <span ref={indRef} className="ind" id="ind" aria-hidden="true" />
              {Object.keys(TABS).map((t) => (
                <button
                  key={t}
                  type="button"
                  aria-current={tab === t ? 'page' : undefined}
                  onClick={() => switchTab(t)}
                >
                  {t}
                </button>
              ))}
            </nav>
          </div>

          <div className="who">
            <Link to="/" className="btn sm ghost" style={{ textDecoration: 'none' }}>
              ← Customer Store
            </Link>
            <span style={{ flex: 1 }} />
            <span className="whobox">
              <span className="avatar">{getInitials(user?.name || 'Admin')}</span>
              {user?.name || 'Admin'} (Signed in)
            </span>

            <div className="nt-tools">
              <button
                className="nt-ic"
                type="button"
                aria-label={soundEnabled ? 'Sound on' : 'Sound off'}
                aria-pressed={soundEnabled}
                title="Notification sound"
                onClick={() => setSoundEnabled((s) => !s)}
              >
                {soundEnabled ? '🔊' : '🔇'}
              </button>
              <button
                className={`bell${ringBell ? ' ring' : ''}`}
                type="button"
                aria-label="Notifications"
                aria-expanded={notifOpen}
                onClick={() => {
                  const next = !notifOpen
                  setNotifOpen(next)
                  if (next) markAllNotificationsRead()
                }}
              >
                <svg viewBox="0 0 24 24">
                  <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
                  <path d="M13.7 21a2 2 0 0 1-3.4 0" />
                </svg>
                <b hidden={unreadCount === 0}>
                  {unreadCount > 9 ? '9+' : unreadCount}
                </b>
              </button>

              {notifOpen && (
                <div className="ntp" id="ntp">
                  <div className="ntp-h">
                    <b>Notifications</b>
                    <button
                      type="button"
                      className="nt-link"
                      onClick={clearNotifications}
                    >
                      Clear all
                    </button>
                  </div>
                  <div id="ntList">
                    {notifs.length === 0 ? (
                      <div className="nt-empty">No notifications yet</div>
                    ) : (
                      notifs.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          className={`nti${n.read ? ' rd' : ''}`}
                          onClick={() => {
                            setNotifOpen(false)
                            switchTab('Orders')
                          }}
                        >
                          <span className="d" />
                          <span>
                            <b>New order {n.id}</b>
                            <small>
                              {n.cust} · {n.rest} · {moneyInr(n.total)}
                            </small>
                            <small>{n.time}</small>
                          </span>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            <button
              className="btn sm logout"
              type="button"
              aria-haspopup="dialog"
              onClick={() => setLogoutModalOpen(true)}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                <path className="arr" d="M16 17l5-5-5-5M21 12H9" />
              </svg>
              Log out
            </button>
          </div>
        </div>
      </header>

      <main className="wrap">
        <section className="hero">
          <div className="fx" aria-hidden="true">
            <span className="orb o1" />
            <span className="orb o2" />
            <span className="food f1">🍔</span>
            <span className="food f2">🍕</span>
            <span className="food f3">🍜</span>
            <span className="food f4">🥗</span>
            <span className="road" />
            <span className="rider">🛵</span>
          </div>
          <div>
            <h1>{title}</h1>
            <p>{subtitle}</p>
          </div>

          <LiveMonitorCanvas />

          {tab === 'Orders' && (
            <div className="seg" role="group" aria-label="Order filter" id="seg">
              <button
                type="button"
                aria-pressed={filter === 'all'}
                onClick={() => setFilter('all')}
              >
                All orders
              </button>
              <button
                type="button"
                aria-pressed={filter === 'new'}
                onClick={() => setFilter('new')}
              >
                New only
              </button>
              <button
                type="button"
                aria-pressed={filter === 'cancel'}
                onClick={() => setFilter('cancel')}
              >
                Cancelled <span className="cn">{cxCount}</span>
              </button>
            </div>
          )}
        </section>

        <section className="stats" aria-label="Summary">
          {stats.map((st) => (
            <div key={st.label} className={`stat ${st.cls}`}>
              <div className="dot">{st.dot}</div>
              <div>
                <b>{st.val}</b>
                <span>{st.label}</span>
              </div>
            </div>
          ))}
        </section>

        <section className="grid swap" id="view" key={tab}>
          {tab === 'Orders' && (
            <div
              className={`panel orders-panel${
                filter === 'cancel' ? ' cx-view' : ''
              }`}
            >
              <div className="ph">
                <div className="ico">{filter === 'cancel' ? '🚫' : '🧾'}</div>
                <div>
                  <h2>{filter === 'cancel' ? 'Cancelled orders' : 'Orders'}</h2>
                  <small>
                    {filter === 'cancel'
                      ? 'Orders that were cancelled, with reason and refund details'
                      : 'Update status as each order moves along'}
                  </small>
                </div>
                <span className="badge">
                  {filteredOrders.length}{' '}
                  {filter === 'cancel' ? 'cancelled' : 'orders'}
                </span>
              </div>

              <div className="scroll">
                {filteredOrders.length === 0 ? (
                  <div className="empty">
                    {filter === 'cancel'
                      ? 'No cancelled orders.'
                      : 'No orders match this filter.'}
                  </div>
                ) : (
                  <table>
                    <thead>
                      <tr>
                        <th>Order</th>
                        <th>Customer</th>
                        <th>Total</th>
                        <th>Rider</th>
                        <th>Status</th>
                        <th>Action</th>
                        <th>Update</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredOrders.map((o) => {
                        const assignedRider = riders.find((r) => r.id === o.rider)
                        const lvl =
                          { new: 1, prep: 2, way: 3, done: 4 }[o.status] || 0
                        const col = UPD_COL[o.status] || '#ef4444'
                        const updIdx = UPD_KEYS.indexOf(o.status)
                        const prevIdx =
                          prevStatusIdxMap[o.id] != null
                            ? prevStatusIdxMap[o.id]
                            : updIdx

                        return (
                          <tr key={o.id} className={o._new ? 'nt-flash' : ''}>
                            <td>
                              <b>{o.id}</b>
                            </td>
                            <td>
                              {o.cust}
                              <small>{o.rest}</small>
                              <small>
                                {o.items} item{o.items > 1 ? 's' : ''}
                              </small>
                            </td>
                            <td className="price">
                              {moneyInr(o.total)}
                              <small>{o.pay}</small>
                            </td>
                            <td>
                              {assignedRider ? (
                                <span className={`rdr${o._ra ? ' arrive' : ''}`}>
                                  <span className="rdr-av">
                                    {getInitials(assignedRider.name)}
                                    <i className="rdr-live" />
                                  </span>
                                  <span className="rdr-t">
                                    <b>{assignedRider.name}</b>
                                    <small>ASSIGNED</small>
                                  </span>
                                  <svg
                                    className="rdr-ck"
                                    viewBox="0 0 24 24"
                                    aria-hidden="true"
                                  >
                                    <circle cx="12" cy="12" r="10" />
                                    <path d="M7.5 12.5l3 3 6-6.5" />
                                  </svg>
                                </span>
                              ) : o.status === 'done' || o.status === 'cancel' ? (
                                <small>—</small>
                              ) : availableRiders.length === 0 ? (
                                <small>No rider free</small>
                              ) : (
                                <span className="rsel">
                                  <span className="rsel-r" aria-hidden="true">
                                    <i />
                                    <i />
                                    <svg viewBox="0 0 24 24">
                                      <circle cx="12" cy="8" r="3.6" />
                                      <path d="M4.5 20c.6-3.8 3.7-6 7.5-6s6.9 2.2 7.5 6" />
                                    </svg>
                                  </span>
                                  <select
                                    aria-label={`Assign rider to ${o.id}`}
                                    value=""
                                    onChange={(e) => {
                                      if (e.target.value) {
                                        assignRiderToOrder(o.id, e.target.value)
                                      }
                                    }}
                                  >
                                    <option value="">Assign…</option>
                                    {availableRiders.map((r) => (
                                      <option key={r.id} value={r.id}>
                                        {r.name}
                                      </option>
                                    ))}
                                  </select>
                                </span>
                              )}
                            </td>
                            <td className="c-stat">
                              <span className={`os ${o.status}`}>
                                <OrderStatusIcon status={o.status} />
                                {o.status === 'way' && (
                                  <>
                                    <span className="spd sp1" />
                                    <span className="spd sp2" />
                                  </>
                                )}
                                {o.status === 'done' && (
                                  <>
                                    <span className="spk k1" />
                                    <span className="spk k2" />
                                    <span className="spk k3" />
                                    <span className="spk k4" />
                                  </>
                                )}
                                <span className="lbl">
                                  {STATUS_LABELS[o.status] || o.status}
                                </span>
                              </span>
                              <div
                                className={`trk${
                                  o.status === 'cancel' ? ' cancel' : ''
                                }`}
                                style={{ '--c': col }}
                                aria-hidden="true"
                              >
                                {[1, 2, 3, 4].map((n) => (
                                  <i
                                    key={n}
                                    className={`${n <= lvl ? 'on' : ''}${
                                      n === lvl && o.status !== 'done' ? ' cur' : ''
                                    }`}
                                  />
                                ))}
                              </div>
                              {o.recvAt && <small>Received {o.recvAt}</small>}
                              {o.doneAt && <small>Delivered {o.doneAt}</small>}
                              {o.cancelAt && (
                                <>
                                  <small>Cancelled {o.cancelAt}</small>
                                  {o.cancelReason && (
                                    <small>{o.cancelReason}</small>
                                  )}
                                  {o.refund && <small>{o.refund}</small>}
                                </>
                              )}
                            </td>
                            <td className="c-act">
                              {o.status === 'new' && (
                                <div className="cx-wrap">
                                  <button
                                    type="button"
                                    className="btn sm"
                                    onClick={() => updateOrderStatus(o.id, 'prep')}
                                  >
                                    Order received
                                  </button>
                                  <button
                                    type="button"
                                    className="btn sm danger"
                                    onClick={() => setCancelTarget(o)}
                                  >
                                    Cancel
                                  </button>
                                </div>
                              )}
                              {o.status === 'prep' && (
                                <div className="cx-wrap">
                                  <small>Assign a rider</small>
                                  <button
                                    type="button"
                                    className="btn sm danger"
                                    onClick={() => setCancelTarget(o)}
                                  >
                                    Cancel
                                  </button>
                                </div>
                              )}
                              {o.status === 'way' && (
                                <div className="cx-wrap">
                                  <button
                                    type="button"
                                    className="btn lime sm"
                                    onClick={() => {
                                      if (confirmDeliverId !== o.id) {
                                        setConfirmDeliverId(o.id)
                                        showToast('Tap again to confirm delivery')
                                        return
                                      }
                                      setConfirmDeliverId(null)
                                      updateOrderStatus(o.id, 'done')
                                    }}
                                  >
                                    {confirmDeliverId === o.id
                                      ? 'Tap again to confirm'
                                      : 'Delivery confirm'}
                                  </button>
                                  <button
                                    type="button"
                                    className="btn sm danger"
                                    onClick={() => setCancelTarget(o)}
                                  >
                                    Cancel
                                  </button>
                                </div>
                              )}
                              {(o.status === 'done' || o.status === 'cancel') && (
                                <small>—</small>
                              )}
                            </td>
                            <td className="c-upd">
                              {o.status === 'cancel' ? (
                                <span className="upd-x">Order cancelled</span>
                              ) : (
                                <>
                                  <div
                                    className={`upd${updIdx < 0 ? ' none' : ''}`}
                                    role="group"
                                    aria-label={`Update status of ${o.id}`}
                                    style={{
                                      '--i': updIdx,
                                      '--p': prevIdx,
                                      '--c': col,
                                    }}
                                  >
                                    {UPD_KEYS.map((k) => (
                                      <button
                                        key={k}
                                        type="button"
                                        style={{ '--b': UPD_COL[k] }}
                                        className={k === o.status ? 'act' : ''}
                                        aria-pressed={k === o.status}
                                        aria-label={`Set ${o.id} to ${STATUS_LABELS[k]}`}
                                        title={STATUS_LABELS[k]}
                                        onClick={() => handleStatusPillClick(o, k)}
                                      >
                                        <OrderStatusIcon status={k} />
                                      </button>
                                    ))}
                                  </div>
                                  <span className="upd-l">
                                    {STATUS_LABELS[o.status]}
                                  </span>
                                </>
                              )}
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          )}

          {tab === 'Restaurants' && (
            <>
              <div className="panel">
                <div className="ph">
                  <div className="ico">🏪</div>
                  <div>
                    <h2>Restaurants</h2>
                    <small>Search, filter, edit, open/close, or remove restaurants</small>
                  </div>
                  <span className="badge">
                    {restaurants.filter((r) => r.open !== false).length} open · {restaurants.length} total
                  </span>
                </div>

                <div
                  className="form"
                  style={{ gridTemplateColumns: '1.4fr 1fr 1fr', marginBottom: 14 }}
                >
                  <label>
                    Search restaurants
                    <input
                      type="search"
                      value={restSearch}
                      onChange={(e) => setRestSearch(e.target.value)}
                      placeholder="Name, address, phone, description…"
                    />
                  </label>
                  <label>
                    Status
                    <select
                      value={restStatusFilter}
                      onChange={(e) => setRestStatusFilter(e.target.value)}
                    >
                      <option value="all">All statuses</option>
                      <option value="open">Open only</option>
                      <option value="closed">Closed only</option>
                    </select>
                  </label>
                  <label>
                    Category / Group
                    <select
                      value={restGroupFilter}
                      onChange={(e) => setRestGroupFilter(e.target.value)}
                    >
                      <option value="all">All groups</option>
                      {restaurantGroups.map((g) => (
                        <option key={g} value={g}>
                          {g}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                {filteredRestaurants.length === 0 ? (
                  <div className="empty">
                    {restaurants.length === 0
                      ? 'No restaurants in MongoDB yet. Use the form on the right to add your first restaurant.'
                      : 'No restaurants match your current search or filter.'}
                  </div>
                ) : (
                  filteredRestaurants.map((r) => {
                    const n = (r.items || []).length
                    return (
                      <div key={r.id} className="row" style={{ flexWrap: 'wrap' }}>
                        {r.image ? (
                          <img
                            className="rimg"
                            src={r.image}
                            alt={r.name}
                            loading="lazy"
                          />
                        ) : (
                          <span className="rimg ph0" aria-hidden="true">
                            🍽️
                          </span>
                        )}
                        <div className="t">
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                            <b>{r.name}</b>
                            <span className="tg" style={{ fontSize: 11 }}>#{r.id}</span>
                            <span className={`tg ${r.approved === false ? 'low' : ''}`} style={{ fontSize: 11 }}>
                              {r.approved === false ? 'Pending approval' : 'Approved'}
                            </span>
                          </div>
                          <small>{r.group}{r.meta ? ` · ${r.meta}` : ''}</small>
                          {(r.description || r.note) && (
                            <small style={{ display: 'block', fontStyle: 'italic' }}>
                              {r.description || r.note}
                            </small>
                          )}
                          {(r.address || r.phone) && (
                            <small style={{ display: 'block' }}>
                              {r.address ? `📍 ${r.address}` : ''}
                              {r.address && r.phone ? ' · ' : ''}
                              {r.phone ? `📞 ${r.phone}` : ''}
                            </small>
                          )}
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                          {n > 0 && (
                            <button
                              type="button"
                              className="btn sm ghost"
                              onClick={() => {
                                setMenuRest(r.name)
                                switchTab('Menu')
                              }}
                            >
                              Menu ({n})
                            </button>
                          )}
                          <button
                            type="button"
                            className="btn sm ghost"
                            onClick={() => {
                              setEditRestErr('')
                              setEditRestFile(null)
                              setEditRest({
                                id: r.id,
                                _id: r._id,
                                name: r.name || '',
                                group: r.group || 'Restaurants & Hotels',
                                meta: r.meta || '',
                                description: r.description || r.note || '',
                                note: r.note || '',
                                address: r.address || '',
                                phone: r.phone || '',
                                open: r.open !== false,
                                approved: r.approved !== false,
                                image: r.image || '',
                                imagePublicId: r.imagePublicId || '',
                              })
                            }}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className="btn sm danger"
                            onClick={() =>
                              setDeleteTarget({
                                kind: 'restaurant',
                                payload: r,
                                title: `Delete ${r.name}?`,
                                message: `Are you sure you want to permanently delete "${r.name}"?`,
                                warning:
                                  n > 0
                                    ? `This will also delete ${n} food item(s) belonging to ${r.name}.`
                                    : 'The restaurant and its Cloudinary image (if unused elsewhere) will be removed.',
                                confirmLabel: 'Delete restaurant',
                              })
                            }
                          >
                            Delete
                          </button>
                          <label className="sw" title={r.open !== false ? 'Open' : 'Closed'}>
                            <input
                              type="checkbox"
                              checked={r.open !== false}
                              onChange={() => toggleRestaurantOpen(r.id)}
                              aria-label={`${r.name} open`}
                            />
                            <i />
                          </label>
                        </div>
                      </div>
                    )
                  })
                )}
              </div>

              <div className="panel">
                <div className="ph">
                  <div className="ico">➕</div>
                  <div>
                    <h2>Add restaurant</h2>
                    <small>Saved in MongoDB &amp; published immediately</small>
                  </div>
                </div>
                <div className="form" style={{ gridTemplateColumns: '1fr' }}>
                  <label>
                    Restaurant name *
                    <input
                      value={newRestName}
                      onChange={(e) => {
                        setNewRestName(e.target.value)
                        setRestFormErr('')
                      }}
                      placeholder="e.g. Copper Kitchen"
                      disabled={restSubmitting}
                    />
                  </label>
                  <label>
                    Category / Group
                    <select
                      value={newRestGroup}
                      onChange={(e) => setNewRestGroup(e.target.value)}
                      disabled={restSubmitting}
                    >
                      {restaurantGroups.map((g) => (
                        <option key={g} value={g}>
                          {g}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Cuisine / Tagline
                    <input
                      value={newRestCuisine}
                      onChange={(e) => setNewRestCuisine(e.target.value)}
                      placeholder="e.g. Biryani & Kerala Meals"
                      disabled={restSubmitting}
                    />
                  </label>
                  <label>
                    Description
                    <input
                      value={newRestDesc}
                      onChange={(e) => setNewRestDesc(e.target.value)}
                      placeholder="Short description shown to customers"
                      disabled={restSubmitting}
                    />
                  </label>
                  <label>
                    Address
                    <input
                      value={newRestAddress}
                      onChange={(e) => setNewRestAddress(e.target.value)}
                      placeholder="Street, area, city"
                      disabled={restSubmitting}
                    />
                  </label>
                  <label>
                    Phone number
                    <input
                      value={newRestPhone}
                      onChange={(e) => setNewRestPhone(e.target.value)}
                      placeholder="+91 98765 43210"
                      disabled={restSubmitting}
                    />
                  </label>
                  <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                    <span>Open immediately</span>
                    <span className="sw">
                      <input
                        type="checkbox"
                        checked={newRestOpen}
                        onChange={(e) => setNewRestOpen(e.target.checked)}
                        disabled={restSubmitting}
                      />
                      <i />
                    </span>
                  </label>
                  <FoodImageUpload
                    label="Restaurant image"
                    folder="restaurants"
                    value={newRestImage}
                    publicId={newRestPublicId}
                    pendingFile={newRestFile}
                    onFileSelect={setNewRestFile}
                    onChange={setNewRestImage}
                    onPublicIdChange={setNewRestPublicId}
                    disabled={restSubmitting}
                  />
                </div>
                {restFormErr && (
                  <div className="cx-err" style={{ display: 'block', marginBottom: 12 }} role="alert">
                    {restFormErr}
                  </div>
                )}
                <button
                  type="button"
                  className="btn lime"
                  disabled={restSubmitting}
                  onClick={async () => {
                    const name = newRestName.trim()
                    if (name.length < 2) {
                      setRestFormErr('Enter a restaurant name (at least 2 characters).')
                      showToast('Enter a restaurant name')
                      return
                    }
                    setRestFormErr('')
                    setRestSubmitting(true)
                    let uploadedPublicId = ''
                    try {
                      const imgData = await prepareImageForSubmit(
                        newRestFile,
                        newRestImage,
                        newRestPublicId,
                        'restaurants'
                      )
                      uploadedPublicId = imgData.uploadedPublicId
                      const res = await addRestaurant({
                        name,
                        group: newRestGroup,
                        cuisine: newRestCuisine.trim(),
                        description: newRestDesc.trim(),
                        note: newRestDesc.trim() || newRestCuisine.trim(),
                        address: newRestAddress.trim(),
                        phone: newRestPhone.trim(),
                        open: newRestOpen,
                        image: imgData.image,
                        imagePublicId: imgData.imagePublicId,
                      })
                      if (res.ok) {
                        setNewRestName('')
                        setNewRestCuisine('')
                        setNewRestDesc('')
                        setNewRestAddress('')
                        setNewRestPhone('')
                        setNewRestOpen(true)
                        setNewRestImage('')
                        setNewRestPublicId('')
                        setNewRestFile(null)
                      } else {
                        await cleanupFailedUpload(uploadedPublicId)
                        setRestFormErr(res.error || 'Failed to add restaurant.')
                      }
                    } catch (err) {
                      await cleanupFailedUpload(uploadedPublicId)
                      setRestFormErr(err?.message || 'Image upload failed.')
                    } finally {
                      setRestSubmitting(false)
                    }
                  }}
                >
                  {restSubmitting ? 'Saving restaurant…' : 'Add restaurant'}
                </button>
              </div>
            </>
          )}

          {tab === 'Categories' && (
            <>
              <div className="panel">
                <div className="ph">
                  <div className="ico">🗂️</div>
                  <div>
                    <h2>Food Categories</h2>
                    <small>Synced with customer Categories carousel</small>
                  </div>
                  <span className="badge">{categories.length} categories</span>
                </div>

                <div className="form" style={{ gridTemplateColumns: '1fr', marginBottom: 14 }}>
                  <label>
                    Search categories
                    <input
                      type="search"
                      value={catSearch}
                      onChange={(e) => setCatSearch(e.target.value)}
                      placeholder="Search by category name or description…"
                    />
                  </label>
                </div>

                {filteredCategories.length === 0 ? (
                  <div className="empty">
                    {categories.length === 0
                      ? 'No food categories yet. Add one on the right to organize your menu.'
                      : 'No categories match your search.'}
                  </div>
                ) : (
                  filteredCategories.map((c) => {
                    const dishCount = categoryCounts[c.name] || 0
                    return (
                      <div key={c._id || c.name} className="row" style={{ flexWrap: 'wrap' }}>
                        {c.image ? (
                          <img
                            className="rimg"
                            src={c.image}
                            alt={c.name}
                            loading="lazy"
                          />
                        ) : (
                          <span className="rimg ph0" aria-hidden="true">
                            {c.emoji || '🍴'}
                          </span>
                        )}
                        <div className="t">
                          <b>
                            {c.emoji ? `${c.emoji} ` : ''}
                            {c.name}
                          </b>
                          <small>{dishCount} menu dish{dishCount === 1 ? '' : 'es'}</small>
                          {c.description && <small style={{ display: 'block' }}>{c.description}</small>}
                        </div>
                        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                          <button
                            type="button"
                            className="btn sm ghost"
                            onClick={() => {
                              setEditCatErr('')
                              setEditCatFile(null)
                              setEditCat({
                                _id: c._id,
                                originalName: c.name,
                                name: c.name || '',
                                emoji: c.emoji || '🍽️',
                                description: c.description || '',
                                image: c.image || '',
                                imagePublicId: c.imagePublicId || '',
                              })
                            }}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className="btn sm danger"
                            onClick={() =>
                              setDeleteTarget({
                                kind: 'category',
                                payload: c,
                                title: `Delete "${c.name}"?`,
                                message: `Remove the category "${c.name}" from Bytzo?`,
                                warning:
                                  dishCount > 0
                                    ? `${dishCount} food item(s) currently use this category. You must reassign or delete them before deleting this category.`
                                    : null,
                                confirmLabel: 'Delete category',
                              })
                            }
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    )
                  })
                )}
              </div>

              <div className="panel">
                <div className="ph">
                  <div className="ico">➕</div>
                  <div>
                    <h2>Add category</h2>
                    <small>Appears in Categories &amp; Menu selection</small>
                  </div>
                </div>
                <div className="form" style={{ gridTemplateColumns: '1fr' }}>
                  <label>
                    Category name *
                    <input
                      value={newCatName}
                      onChange={(e) => {
                        setNewCatName(e.target.value)
                        setCatFormErr('')
                      }}
                      placeholder="e.g. Seafood Specials"
                      disabled={catSubmitting}
                    />
                  </label>
                  <label>
                    Emoji icon
                    <input
                      value={newCatEmoji}
                      onChange={(e) => setNewCatEmoji(e.target.value)}
                      placeholder="🍤"
                      disabled={catSubmitting}
                    />
                  </label>
                  <label>
                    Description
                    <input
                      value={newCatDesc}
                      onChange={(e) => setNewCatDesc(e.target.value)}
                      placeholder="Short category description"
                      disabled={catSubmitting}
                    />
                  </label>
                  <FoodImageUpload
                    label="Category image"
                    folder="categories"
                    value={newCatImage}
                    publicId={newCatPublicId}
                    pendingFile={newCatFile}
                    onFileSelect={setNewCatFile}
                    onChange={setNewCatImage}
                    onPublicIdChange={setNewCatPublicId}
                    disabled={catSubmitting}
                  />
                </div>
                {catFormErr && (
                  <div className="cx-err" style={{ display: 'block', marginBottom: 12 }} role="alert">
                    {catFormErr}
                  </div>
                )}
                <button
                  type="button"
                  className="btn lime"
                  disabled={catSubmitting}
                  onClick={async () => {
                    if (!newCatName.trim()) {
                      setCatFormErr('Enter a category name.')
                      showToast('Enter a category name')
                      return
                    }
                    setCatFormErr('')
                    setCatSubmitting(true)
                    let uploadedPublicId = ''
                    try {
                      const imgData = await prepareImageForSubmit(
                        newCatFile,
                        newCatImage,
                        newCatPublicId,
                        'categories'
                      )
                      uploadedPublicId = imgData.uploadedPublicId
                      const res = await addCategory({
                        name: newCatName.trim(),
                        emoji: newCatEmoji.trim() || '🍴',
                        description: newCatDesc.trim(),
                        image: imgData.image,
                        imagePublicId: imgData.imagePublicId,
                      })
                      if (res.ok) {
                        setNewCatName('')
                        setNewCatEmoji('🍽️')
                        setNewCatDesc('')
                        setNewCatImage('')
                        setNewCatPublicId('')
                        setNewCatFile(null)
                      } else {
                        await cleanupFailedUpload(uploadedPublicId)
                        setCatFormErr(res.error || 'Failed to add category.')
                      }
                    } catch (err) {
                      await cleanupFailedUpload(uploadedPublicId)
                      setCatFormErr(err?.message || 'Image upload failed.')
                    } finally {
                      setCatSubmitting(false)
                    }
                  }}
                >
                  {catSubmitting ? 'Saving category…' : 'Add category'}
                </button>
              </div>
            </>
          )}

          {tab === 'Menu' && (
            <>
              <div className="panel">
                <div className="ph">
                  <div className="ico">🍽️</div>
                  <div>
                    <h2>Food &amp; Menu Items</h2>
                    <small>Add, edit, toggle stock, or remove dishes</small>
                  </div>
                  <span className="badge">
                    {filteredMenuEntries.length} / {allMenuEntries.length} items
                  </span>
                </div>

                <div
                  className="form"
                  style={{ gridTemplateColumns: '1.3fr 1fr 1fr', marginBottom: 14 }}
                >
                  <label>
                    Search food items
                    <input
                      type="search"
                      value={menuSearch}
                      onChange={(e) => setMenuSearch(e.target.value)}
                      placeholder="Dish name, description, restaurant…"
                    />
                  </label>
                  <label>
                    Category
                    <select
                      value={menuCatFilter}
                      onChange={(e) => setMenuCatFilter(e.target.value)}
                    >
                      <option value="all">All categories</option>
                      {categories.map((c) => (
                        <option key={c.name} value={c.name}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Availability / Diet
                    <select
                      value={menuStatusFilter}
                      onChange={(e) => setMenuStatusFilter(e.target.value)}
                    >
                      <option value="all">All items</option>
                      <option value="available">Available only</option>
                      <option value="unavailable">Unavailable / Out of stock</option>
                      <option value="veg">Veg only</option>
                      <option value="nonveg">Non-Veg only</option>
                    </select>
                  </label>
                </div>

                <div className="chips" role="group" aria-label="Filter menu by restaurant">
                  <button
                    type="button"
                    className="chip noimg"
                    aria-pressed={menuRest === 'all'}
                    onClick={() => setMenuRest('all')}
                  >
                    All <b>{allMenuEntries.length}</b>
                  </button>
                  {restaurantNamesWithMenu.map((n) => {
                    const r = restaurants.find((x) => x.name === n)
                    const cnt = allMenuEntries.filter((m) => m.restName === n).length
                    return (
                      <button
                        key={n}
                        type="button"
                        className={`chip ${r?.image ? '' : 'noimg'}`}
                        aria-pressed={menuRest === n}
                        onClick={() => setMenuRest(n)}
                      >
                        {r?.image && <img src={r.image} alt="" />}
                        {n} <b>{cnt}</b>
                      </button>
                    )
                  })}
                </div>

                {filteredRestaurantNamesWithMenu.length === 0 ? (
                  <div className="empty">
                    {allMenuEntries.length === 0
                      ? restaurants.length === 0
                        ? 'Add a restaurant first in the Restaurants tab, then add food items here.'
                        : 'No food items added yet. Use the form on the right to add your first dish.'
                      : 'No food items match your active search or filters.'}
                  </div>
                ) : (
                  filteredRestaurantNamesWithMenu.map((n) => {
                    const r = restaurants.find((x) => x.name === n) || {}
                    const items = filteredMenuEntries.filter((m) => m.restName === n)
                    return (
                      <div key={n}>
                        <div className="mgrp">
                          {r.image && <img src={r.image} alt="" />}
                          <div>
                            <h3>{n}</h3>
                            <small>{r.description || r.note || r.meta || ''}</small>
                          </div>
                        </div>
                        {items.map((m, idx) => {
                          const isAvail = m.available !== false && !m.out && Number(m.qty ?? 1) > 0
                          return (
                            <div
                              key={m.id}
                              className="row mrow in"
                              style={{
                                flexWrap: 'wrap',
                                animationDelay: `${Math.min(idx, 10) * 0.04}s`,
                              }}
                            >
                              {m.image ? (
                                <img
                                  className="rimg"
                                  src={m.image}
                                  alt={m.name}
                                  loading="lazy"
                                />
                              ) : (
                                <span className="rimg ph0" aria-hidden="true">
                                  🍽️
                                </span>
                              )}
                              <div className="t">
                                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                                  <b>{m.name}</b>
                                  <span className="tg" style={{ fontSize: 11 }}>{m.category}</span>
                                  <span className="tg" style={{ fontSize: 11 }}>
                                    {DIET_LABELS[m.diet || 'unknown']}
                                  </span>
                                </div>
                                {m.desc && m.desc !== n && <small style={{ display: 'block' }}>{m.desc}</small>}
                                <small style={{ display: 'block' }}>
                                  Stock: <strong>{m.qty ?? 0}</strong> ·{' '}
                                  {isAvail ? 'Available' : 'Unavailable'}
                                </small>
                              </div>
                              <span className="price">{priceRangeText(m)}</span>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                <button
                                  type="button"
                                  className="btn sm ghost"
                                  onClick={() => {
                                    setEditFoodErr('')
                                    setEditFoodFile(null)
                                    setEditFood({
                                      id: m.id,
                                      _id: m._id,
                                      restName: m.restName,
                                      shopId: m.shopId,
                                      category: m.category || categories[0]?.name || '',
                                      name: m.name || '',
                                      desc: m.desc || '',
                                      price: String(m.priceMin ?? m.price ?? 0),
                                      qty: String(m.qty ?? 20),
                                      diet: m.diet || 'unknown',
                                      available: m.available !== false,
                                      image: m.image || '',
                                      imagePublicId: m.imagePublicId || '',
                                    })
                                  }}
                                >
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  className="btn sm danger"
                                  onClick={() =>
                                    setDeleteTarget({
                                      kind: 'food',
                                      payload: { ...m, restName: n },
                                      title: `Delete "${m.name}"?`,
                                      message: `Remove "${m.name}" from ${n}? It will immediately disappear from the customer storefront.`,
                                      confirmLabel: 'Delete item',
                                    })
                                  }
                                >
                                  Delete
                                </button>
                                <label className="sw" title={m.available !== false ? 'Available' : 'Unavailable'}>
                                  <input
                                    type="checkbox"
                                    checked={m.available !== false}
                                    onChange={() =>
                                      toggleMenuItemAvailability(n, m.id, m.name)
                                    }
                                    aria-label={`${m.name} available`}
                                  />
                                  <i />
                                </label>
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    )
                  })
                )}

                <p className="fnote">
                  * Estimated price, to be confirmed with the shop.
                </p>
              </div>

              <div className="panel">
                <div className="ph">
                  <div className="ico">➕</div>
                  <div>
                    <h2>Add food / menu item</h2>
                    <small>Saved in MongoDB &amp; synced to customer storefront</small>
                  </div>
                </div>
                {restaurants.length === 0 ? (
                  <div className="note">
                    Create at least one restaurant in the{' '}
                    <button
                      type="button"
                      className="btn sm ghost"
                      onClick={() => switchTab('Restaurants')}
                    >
                      Restaurants tab
                    </button>{' '}
                    before adding food items.
                  </div>
                ) : (
                  <>
                    <div className="form" style={{ gridTemplateColumns: '1fr' }}>
                      <label>
                        Restaurant *
                        <select
                          value={effectiveMenuFormRest}
                          onChange={(e) => setMenuFormRest(e.target.value)}
                          disabled={menuSubmitting}
                        >
                          {restaurants.map((r) => (
                            <option key={r.id} value={r.name}>
                              {r.name}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label>
                        Category *
                        {categories.length > 0 ? (
                          <select
                            value={effectiveMenuFormCat}
                            onChange={(e) => setMenuFormCat(e.target.value)}
                            disabled={menuSubmitting}
                          >
                            {categories.map((c) => (
                              <option key={c.name} value={c.name}>
                                {c.name}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <input
                            value={menuFormCat}
                            onChange={(e) => setMenuFormCat(e.target.value)}
                            placeholder="e.g. Biryani"
                            disabled={menuSubmitting}
                          />
                        )}
                      </label>
                      <label>
                        Food name *
                        <input
                          value={menuFormName}
                          onChange={(e) => {
                            setMenuFormName(e.target.value)
                            setMenuFormErr('')
                          }}
                          placeholder="Dish name"
                          disabled={menuSubmitting}
                        />
                      </label>
                      <label>
                        Description
                        <input
                          value={menuFormDesc}
                          onChange={(e) => setMenuFormDesc(e.target.value)}
                          placeholder="Short description"
                          disabled={menuSubmitting}
                        />
                      </label>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                        <label>
                          Price (₹) *
                          <input
                            type="number"
                            step="1"
                            min="0"
                            value={menuFormPrice}
                            onChange={(e) => {
                              setMenuFormPrice(e.target.value)
                              setMenuFormErr('')
                            }}
                            placeholder="180"
                            disabled={menuSubmitting}
                          />
                        </label>
                        <label>
                          Stock quantity
                          <input
                            type="number"
                            step="1"
                            min="0"
                            value={menuFormQty}
                            onChange={(e) => setMenuFormQty(e.target.value)}
                            placeholder="20"
                            disabled={menuSubmitting}
                          />
                        </label>
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: 12, alignItems: 'end' }}>
                        <label>
                          Veg / Non-Veg
                          <select
                            value={menuFormDiet}
                            onChange={(e) => setMenuFormDiet(e.target.value)}
                            disabled={menuSubmitting}
                          >
                            <option value="veg">Veg</option>
                            <option value="nonveg">Non-Veg</option>
                            <option value="unknown">Ask shop</option>
                          </select>
                        </label>
                        <label style={{ display: 'flex', alignItems: 'center', gap: 8, paddingBottom: 8 }}>
                          <span>Available</span>
                          <span className="sw">
                            <input
                              type="checkbox"
                              checked={menuFormAvailable}
                              onChange={(e) => setMenuFormAvailable(e.target.checked)}
                              disabled={menuSubmitting}
                            />
                            <i />
                          </span>
                        </label>
                      </div>
                      <FoodImageUpload
                        label="Food image"
                        folder="foods"
                        value={menuFormImage}
                        publicId={menuFormPublicId}
                        pendingFile={menuFormFile}
                        onFileSelect={setMenuFormFile}
                        onChange={setMenuFormImage}
                        onPublicIdChange={setMenuFormPublicId}
                        disabled={menuSubmitting}
                      />
                    </div>
                    {menuFormErr && (
                      <div className="cx-err" style={{ display: 'block', marginBottom: 12 }} role="alert">
                        {menuFormErr}
                      </div>
                    )}
                    <button
                      type="button"
                      className="btn lime"
                      disabled={menuSubmitting}
                      onClick={async () => {
                        const p = parseFloat(menuFormPrice)
                        const q = menuFormQty === '' ? 20 : parseInt(menuFormQty, 10)
                        if (!effectiveMenuFormRest) {
                          setMenuFormErr('Select a restaurant.')
                          return
                        }
                        if (!menuFormName.trim() || Number.isNaN(p) || p < 0) {
                          setMenuFormErr('Enter a valid food name and price (0 or greater).')
                          showToast('Enter a name and valid price')
                          return
                        }
                        if (Number.isNaN(q) || q < 0) {
                          setMenuFormErr('Stock quantity must be 0 or greater.')
                          return
                        }
                        setMenuFormErr('')
                        setMenuSubmitting(true)
                        let uploadedPublicId = ''
                        try {
                          const imgData = await prepareImageForSubmit(
                            menuFormFile,
                            menuFormImage,
                            menuFormPublicId,
                            'foods'
                          )
                          uploadedPublicId = imgData.uploadedPublicId
                          const targetRest = restaurants.find((r) => r.name === effectiveMenuFormRest)
                          const res = await addMenuItem({
                            shopId: targetRest?.id,
                            restName: effectiveMenuFormRest,
                            name: menuFormName.trim(),
                            desc: menuFormDesc.trim(),
                            price: p,
                            qty: q,
                            category: effectiveMenuFormCat || 'Biryani',
                            diet: menuFormDiet,
                            available: menuFormAvailable,
                            image: imgData.image,
                            imagePublicId: imgData.imagePublicId,
                          })
                          if (res.ok) {
                            setMenuFormName('')
                            setMenuFormDesc('')
                            setMenuFormPrice('')
                            setMenuFormQty('20')
                            setMenuFormAvailable(true)
                            setMenuFormImage('')
                            setMenuFormPublicId('')
                            setMenuFormFile(null)
                          } else {
                            await cleanupFailedUpload(uploadedPublicId)
                            setMenuFormErr(res.error || 'Failed to add item.')
                          }
                        } catch (err) {
                          await cleanupFailedUpload(uploadedPublicId)
                          setMenuFormErr(err?.message || 'Image upload failed.')
                        } finally {
                          setMenuSubmitting(false)
                        }
                      }}
                    >
                      {menuSubmitting ? 'Saving food item…' : 'Add item'}
                    </button>
                  </>
                )}
              </div>
            </>
          )}

          {tab === 'Delivery' && (
            <>
              <div className="panel">
                <div className="ph">
                  <div className="ico">🛵</div>
                  <div>
                    <h2>Delivery partners</h2>
                    <small>
                      {riders.filter((x) => x.status === 'available').length}{' '}
                      available •{' '}
                      {riders.filter((x) => x.status === 'delivering').length} on
                      delivery
                    </small>
                  </div>
                  <span className="badge">{riders.length} riders</span>
                </div>

                <div
                  className="form"
                  style={{
                    gridTemplateColumns: '1fr 1fr auto',
                    alignItems: 'end',
                  }}
                >
                  <label>
                    Name
                    <input
                      value={riderName}
                      onChange={(e) => setRiderName(e.target.value)}
                      placeholder="Partner name"
                    />
                  </label>
                  <label>
                    Phone
                    <input
                      value={riderPhone}
                      onChange={(e) => setRiderPhone(e.target.value)}
                      placeholder="+91 "
                    />
                  </label>
                  <button
                    className="btn lime"
                    type="button"
                    onClick={() => {
                      if (!riderName.trim()) {
                        showToast("Enter the partner's name")
                        return
                      }
                      addRider(riderName.trim(), riderPhone.trim())
                      setRiderName('')
                      setRiderPhone('')
                    }}
                  >
                    Add partner
                  </button>
                </div>

                {riders.map((x) => {
                  const rmKey = `rm:${x.id}`
                  return (
                    <div
                      key={x.id}
                      className="row"
                      style={{
                        flexWrap: 'wrap',
                        borderColor:
                          x.id === activeSelRider.id ? 'var(--purple-2)' : undefined,
                      }}
                    >
                      <span className="avatar">{getInitials(x.name)}</span>
                      <div className="t">
                        <b>{x.name}</b>
                        <small>
                          {x.phone} • seen {x.seen}
                        </small>
                      </div>
                      <span className={`st ${x.status}`}>
                        {RIDER_STATUS_LABELS[x.status] || x.status}
                      </span>
                      <div className="acts">
                        <button
                          type="button"
                          className="btn sm"
                          onClick={() => setSelRider(x.id)}
                        >
                          Track live
                        </button>
                        {x.status === 'delivering' ? (
                          <>
                            <small>Order {x.order}</small>
                            <button
                              type="button"
                              className="btn lime sm"
                              onClick={() => completeRiderDelivery(x.id)}
                            >
                              Mark delivered
                            </button>
                          </>
                        ) : (
                          <>
                            {x.status === 'available' && (
                              <select
                                aria-label={`Assign order to ${x.name}`}
                                value=""
                                onChange={(e) => {
                                  if (e.target.value) {
                                    assignRiderToOrder(e.target.value, x.id)
                                    setSelRider(x.id)
                                  }
                                }}
                              >
                                <option value="">Assign order…</option>
                                {freeOrdersForAssign.map((o) => (
                                  <option key={o.id} value={o.id}>
                                    {o.id} • {moneyInr(o.total)}
                                  </option>
                                ))}
                              </select>
                            )}
                            <button
                              type="button"
                              className="btn sm"
                              style={{
                                background: 'var(--bad-bg)',
                                color: 'var(--bad)',
                              }}
                              onClick={() =>
                                handleTwoTapDelete(rmKey, () => {
                                  removeRider(x.id)
                                  if (selRider === x.id) {
                                    const next = riders.find((r) => r.id !== x.id)
                                    setSelRider(next ? next.id : '')
                                  }
                                })
                              }
                            >
                              {delKey === rmKey ? 'Tap again' : 'Delete'}
                            </button>
                            <label className="sw" style={{ marginLeft: 'auto' }}>
                              <input
                                type="checkbox"
                                checked={x.status !== 'offline'}
                                onChange={(e) =>
                                  toggleRiderOnline(x.id, e.target.checked)
                                }
                                aria-label={`${x.name} online`}
                              />
                              <i />
                            </label>
                          </>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>

              <div className="panel">
                <div className="ph">
                  <div className="ico">📍</div>
                  <div>
                    <h2>Live tracking</h2>
                    <small>{activeSelRider.name}</small>
                  </div>
                  <span className="badge">
                    {TRACKING_API_CONFIG.apiBase ? 'Live' : 'Demo data'}
                  </span>
                </div>

                {TRACKING_API_CONFIG.trackUrl ? (
                  <iframe
                    className="map"
                    title={`Live map for ${activeSelRider.name}`}
                    src={`${TRACKING_API_CONFIG.trackUrl}${encodeURIComponent(
                      activeSelRider.id
                    )}`}
                  />
                ) : (
                  <>
                    <svg
                      viewBox="0 0 600 380"
                      style={{
                        width: '100%',
                        height: 'auto',
                        borderRadius: 14,
                        display: 'block',
                      }}
                      role="img"
                      aria-label="Demo live map"
                    >
                      <rect width="600" height="380" fill="#f1f0f8" />
                      <path
                        d="M-10 255C120 235 200 335 330 305S520 205 610 235"
                        stroke="#cfe3ff"
                        strokeWidth="40"
                        fill="none"
                      />
                      <rect
                        x="260"
                        y="140"
                        width="150"
                        height="55"
                        rx="10"
                        fill="#dff3d2"
                      />
                      <rect
                        x="450"
                        y="140"
                        width="70"
                        height="55"
                        rx="10"
                        fill="#e7e0fa"
                      />
                      <rect
                        x="110"
                        y="70"
                        width="110"
                        height="35"
                        rx="10"
                        fill="#e7e0fa"
                      />
                      <g
                        stroke="#fff"
                        strokeWidth="12"
                        strokeLinecap="round"
                        fill="none"
                      >
                        <path d="M20 310H580M20 215H580M20 120H580M20 60H580M90 20V360M235 20V360M430 20V360M540 20V360" />
                      </g>
                      <polyline
                        points={ROUTE.map((q) => q.join(',')).join(' ')}
                        stroke="#c4b5fd"
                        strokeWidth="5"
                        fill="none"
                        strokeDasharray="2 8"
                        strokeLinecap="round"
                      />
                      <polyline
                        points={
                          activeSelRider.status === 'delivering'
                            ? trailPts(activeSelRider.prog || 0)
                            : ''
                        }
                        stroke="#6d28d9"
                        strokeWidth="5"
                        fill="none"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                      <g transform="translate(90,310)">
                        <circle r="12" fill="#f59e0b" stroke="#fff" strokeWidth="3" />
                        <text y="4" textAnchor="middle" fontSize="11">
                          🍽
                        </text>
                      </g>
                      <text
                        x="106"
                        y="336"
                        fontSize="12"
                        fontWeight="700"
                        fill="#1b1530"
                      >
                        Restaurant
                      </text>
                      <g transform="translate(430,60)">
                        <circle r="12" fill="#ef4444" stroke="#fff" strokeWidth="3" />
                        <text y="4" textAnchor="middle" fontSize="11">
                          🏠
                        </text>
                      </g>
                      <text
                        x="446"
                        y="48"
                        fontSize="12"
                        fontWeight="700"
                        fill="#1b1530"
                      >
                        Customer
                      </text>
                      {riders
                        .filter((x) => x.status !== 'offline')
                        .map((x, i) => {
                          const del = x.status === 'delivering'
                          const p = del
                            ? routePos(x.prog || 0)
                            : HUBS[i % HUBS.length]
                          return (
                            <g
                              key={x.id}
                              style={{
                                cursor: 'pointer',
                                transform: `translate(${p[0]}px,${p[1]}px)`,
                                transition: 'transform 1s linear',
                              }}
                              onClick={() => setSelRider(x.id)}
                            >
                              <circle
                                r={x.id === activeSelRider.id ? 16 : 12}
                                fill={del ? '#6d28d9' : '#22c55e'}
                                stroke="#fff"
                                strokeWidth="3"
                              />
                              <text
                                y="4"
                                textAnchor="middle"
                                fontSize="10"
                                fontWeight="800"
                                fill="#fff"
                              >
                                {getInitials(x.name)}
                              </text>
                            </g>
                          )
                        })}
                    </svg>
                    <div
                      className="row"
                      style={{ margin: '12px 0 0', display: 'block' }}
                    >
                      {activeSelRider.status !== 'delivering' ? (
                        <>
                          <b>{activeSelRider.name}</b> is{' '}
                          {(
                            RIDER_STATUS_LABELS[activeSelRider.status] || 'idle'
                          ).toLowerCase()}
                          . Assign an order to watch the rider move.
                        </>
                      ) : (activeSelRider.prog || 0) >= 1 ? (
                        <>
                          <b>{activeSelRider.name}</b> has arrived with order{' '}
                          {activeSelRider.order}. Use Delivery confirm in Orders.
                        </>
                      ) : (
                        <>
                          <b>{activeSelRider.name}</b> is delivering{' '}
                          {activeSelRider.order} • arriving in about{' '}
                          {Math.max(
                            1,
                            Math.ceil((1 - (activeSelRider.prog || 0)) * 12)
                          )}{' '}
                          min ({Math.round((activeSelRider.prog || 0) * 100)}% of
                          the way)
                        </>
                      )}
                    </div>
                    <div className="note" style={{ marginTop: 12 }}>
                      <b style={{ color: 'var(--ink)' }}>Demo map.</b> Riders move
                      on a sample route. Configure{' '}
                      <code>TRACKING_API_CONFIG.trackUrl</code> and{' '}
                      <code>TRACKING_API_CONFIG.apiBase</code> in{' '}
                      <code>src/data/initialStore.js</code> when connecting a live
                      tracking backend.
                    </div>
                  </>
                )}
              </div>
            </>
          )}

          {tab === 'Payments' && (
            <>
              <div className="panel full rev-panel">
                <div className="ph">
                  <div className="ico">₹</div>
                  <div>
                    <h2>Revenue today</h2>
                    <small>
                      All orders that are not cancelled, split by payment method
                    </small>
                  </div>
                  <span className="badge">{revenueSummary.liveCount} orders</span>
                </div>
                <div className="rev-wrap">
                  <div className="rev-hero">
                    <span className="rev-l">Revenue today</span>
                    <b>{moneyInr(revenueSummary.gross)}</b>
                    <div className="rev-sub">
                      <span>
                        Refunds <b>−{moneyInr(revenueSummary.refAmt)}</b>
                      </span>
                      <span>
                        Net <b>{moneyInr(revenueSummary.net)}</b>
                      </span>
                    </div>
                  </div>
                  <div className="rev-list">
                    {revenueSummary.rows.map(([k, v]) => {
                      const pc = revenueSummary.gross
                        ? Math.round((v.amt / revenueSummary.gross) * 100)
                        : 0
                      return (
                        <div key={k} className={`rev-row${v.on ? '' : ' off'}`}>
                          <div className="rev-n">
                            <b>{k}</b>
                            <small>
                              {v.n} order{v.n === 1 ? '' : 's'}
                              {v.on ? '' : ' · disabled'}
                            </small>
                          </div>
                          <div className="rev-bar">
                            <i style={{ width: `${pc}%` }} />
                          </div>
                          <div className="rev-v">
                            <b>{moneyInr(v.amt)}</b>
                            <small>{pc}%</small>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              </div>

              <div className="panel">
                <div className="ph">
                  <div className="ico">💳</div>
                  <div>
                    <h2>Payment methods</h2>
                    <small>Currency: Indian Rupee (INR, ₹)</small>
                  </div>
                  <span className="badge">
                    {methods.filter((m) => m.on).length} enabled
                  </span>
                </div>
                {methods.map((m, idx) => (
                  <div key={m.name} className="row">
                    <div className="t">
                      <b>{m.name}</b>
                      <small>{m.meta}</small>
                    </div>
                    <label className="sw">
                      <input
                        type="checkbox"
                        checked={m.on}
                        onChange={() => togglePaymentMethod(idx)}
                        aria-label={`${m.name} enabled`}
                      />
                      <i />
                    </label>
                  </div>
                ))}
              </div>

              <div className="panel">
                <div className="ph">
                  <div className="ico">₹</div>
                  <div>
                    <h2>Charges</h2>
                    <small>Applied at checkout</small>
                  </div>
                </div>
                <div className="form">
                  <label>
                    Delivery fee (₹)
                    <input
                      type="number"
                      min="0"
                      value={feeForm.delivery}
                      onChange={(e) =>
                        setFeeForm((f) => ({
                          ...f,
                          delivery: Math.max(0, parseFloat(e.target.value) || 0),
                        }))
                      }
                    />
                  </label>
                  <label>
                    GST (%)
                    <input
                      type="number"
                      min="0"
                      step="0.5"
                      value={feeForm.gst}
                      onChange={(e) =>
                        setFeeForm((f) => ({
                          ...f,
                          gst: Math.max(0, parseFloat(e.target.value) || 0),
                        }))
                      }
                    />
                  </label>
                  <label>
                    Minimum order (₹)
                    <input
                      type="number"
                      min="0"
                      value={feeForm.min}
                      onChange={(e) =>
                        setFeeForm((f) => ({
                          ...f,
                          min: Math.max(0, parseFloat(e.target.value) || 0),
                        }))
                      }
                    />
                  </label>
                  <label>
                    Cash on Delivery limit (₹)
                    <input
                      type="number"
                      min="0"
                      value={feeForm.cod}
                      onChange={(e) =>
                        setFeeForm((f) => ({
                          ...f,
                          cod: Math.max(0, parseFloat(e.target.value) || 0),
                        }))
                      }
                    />
                  </label>
                </div>
                <button
                  type="button"
                  className="btn lime"
                  onClick={() => saveFees(feeForm)}
                >
                  Save charges
                </button>
              </div>

              <div className="panel full rf-panel">
                <div className="ph">
                  <div className="ico">↩️</div>
                  <div>
                    <h2>Refunds</h2>
                    <small>
                      Each customer can receive at most {refundLimit} refunds,
                      checked against the time of ordering
                    </small>
                  </div>
                  <span className="badge">
                    {
                      eligibleRefundOrders.filter(
                        (o) => getRefundEligibility(o).ok
                      ).length
                    }{' '}
                    eligible
                  </span>
                </div>

                <div className="rf-set">
                  <span>Refund window</span>
                  <input
                    type="number"
                    min="1"
                    max="720"
                    value={refundHours}
                    onChange={(e) =>
                      setRefundHours(
                        Math.max(1, Math.min(720, parseInt(e.target.value, 10) || 24))
                      )
                    }
                    aria-label="Refund window in hours"
                  />
                  <span>hours after ordering</span>
                  <span className="rf-lim">
                    Max {refundLimit} refunds per customer
                  </span>
                </div>

                <div className="scroll">
                  {eligibleRefundOrders.length === 0 ? (
                    <div className="empty">
                      No prepaid cancelled or delivered orders are waiting for a
                      refund.
                    </div>
                  ) : (
                    <table className="rf-t">
                      <thead>
                        <tr>
                          <th>Order</th>
                          <th>Customer</th>
                          <th>Ordered at</th>
                          <th>Amount</th>
                          <th>Refunds used</th>
                          <th>Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {eligibleRefundOrders.map((o) => {
                          const c = getRefundEligibility(o)
                          return (
                            <tr key={o.id}>
                              <td>
                                <b>{o.id}</b>
                              </td>
                              <td>
                                {o.cust}
                                <small>{o.rest}</small>
                              </td>
                              <td>
                                {fmtDateTime(o.orderAt)}
                                <small>{ageText(o.orderAt)}</small>
                              </td>
                              <td className="price">
                                {moneyInr(o.total)}
                                <small>{o.pay}</small>
                              </td>
                              <td>
                                <span
                                  className={`rf-use${
                                    c.used >= refundLimit ? ' full' : ''
                                  }`}
                                >
                                  {c.used}/{refundLimit} used
                                </span>
                              </td>
                              <td>
                                {c.ok ? (
                                  <button
                                    type="button"
                                    className="btn sm"
                                    onClick={() => setRefundTarget(o)}
                                  >
                                    Refund {moneyInr(o.total)}
                                  </button>
                                ) : (
                                  <span className="rf-no">{c.msg}</span>
                                )}
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  )}
                </div>
              </div>

              <div className="panel full rf-panel">
                <div className="ph">
                  <div className="ico">🧾</div>
                  <div>
                    <h2>Refund history</h2>
                    <small>Refunds issued, with order time and refund time</small>
                  </div>
                  <span className="badge">{refunds.length} issued</span>
                </div>
                <div className="scroll">
                  {refunds.length === 0 ? (
                    <div className="empty">No refunds issued yet.</div>
                  ) : (
                    <table className="rf-t">
                      <thead>
                        <tr>
                          <th>Refund</th>
                          <th>Order</th>
                          <th>Customer</th>
                          <th>Ordered at</th>
                          <th>Refunded at</th>
                          <th>Amount</th>
                          <th>Reason</th>
                        </tr>
                      </thead>
                      <tbody>
                        {refunds
                          .slice()
                          .reverse()
                          .map((r) => (
                            <tr key={r.id}>
                              <td>
                                <b>{r.id}</b>
                              </td>
                              <td>{r.order}</td>
                              <td>
                                {r.cust}
                                <small>
                                  Refund {r.n} of {refundLimit}
                                </small>
                              </td>
                              <td>{fmtDateTime(r.orderAt)}</td>
                              <td>{fmtDateTime(r.at)}</td>
                              <td className="price">
                                {moneyInr(r.amt)}
                                <small>{r.pay}</small>
                              </td>
                              <td>{r.reason}</td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  )}
                </div>
              </div>
            </>
          )}

          {tab === 'Customers' && (
            <>
              <div className="panel">
                <div className="ph">
                  <div className="ico">👤</div>
                  <div>
                    <h2>Customers</h2>
                    <small>Based on current orders</small>
                  </div>
                  <span className="badge">{customerSummaries.length} customers</span>
                </div>
                {customerSummaries.map((c) => (
                  <div key={c.name} className="row">
                    <span className="avatar">{getInitials(c.name)}</span>
                    <div className="t">
                      <b>{c.name}</b>
                      <small>
                        {c.n} order{c.n > 1 ? 's' : ''}
                        {c.email ? ` • ${c.email}` : ''}
                        {c.phone ? ` • ${c.phone}` : ''}
                      </small>
                    </div>
                    <span className="price">{moneyInr(c.t)}</span>
                  </div>
                ))}
              </div>

              <div className="panel">
                <div className="ph">
                  <div className="ico">ℹ️</div>
                  <div>
                    <h2>Registered accounts</h2>
                    <small>Customer directory</small>
                  </div>
                  <span className="badge">
                    {registeredCustomers.length} registered
                  </span>
                </div>
                {registeredCustomers.length > 0 &&
                  registeredCustomers.map((rc) => (
                    <div key={rc.email} className="row">
                      <span className="avatar">{getInitials(rc.name)}</span>
                      <div className="t">
                        <b>{rc.name}</b>
                        <small>
                          {rc.email} • {rc.phone}
                        </small>
                      </div>
                      <span className="tg">Registered</span>
                    </div>
                  ))}
                <p
                  style={{
                    margin: 0,
                    color: 'var(--muted)',
                    fontSize: 14,
                    lineHeight: 1.6,
                  }}
                >
                  Connect this page to your Bytzo backend to show server-side
                  customers and orders. All current records synchronize live across
                  Customer, Owner, and Admin views in this browser.
                </p>
              </div>
            </>
          )}

          {tab === 'Requests' && (
            <div className="panel full">
              <div className="ph">
                <div className="ico">📦</div>
                <div>
                  <h2>Owner stock updates</h2>
                  <small>
                    Approve or reject owner menu &amp; inventory changes
                  </small>
                </div>
                <span className="badge">
                  {stockRequests.filter((r) => r.st === 'pending').length} pending
                </span>
              </div>
              {stockRequests.length === 0 ? (
                <p style={{ color: 'var(--muted)' }}>
                  No updates yet. Owner updates appear here.
                </p>
              ) : (
                stockRequests
                  .slice()
                  .reverse()
                  .map((r) => {
                    const desc =
                      r.type === 'add'
                        ? `New item · ${moneyInr(r.price)} · qty ${r.qty}`
                        : r.type === 'qty'
                        ? `Quantity → ${r.qty}`
                        : r.type === 'out'
                        ? 'Marked OUT OF FOOD'
                        : 'Back in stock'
                    return (
                      <div key={r.id} className="row">
                        <div className="t">
                          <b>{r.name}</b> · {r.rest}
                          <br />
                          <small>
                            {desc} · {r.at}
                          </small>
                        </div>
                        <span
                          className={`tg ${
                            r.st === 'pending'
                              ? 'low'
                              : r.st === 'ok'
                              ? ''
                              : 'out'
                          }`}
                        >
                          {r.st === 'pending'
                            ? 'Pending'
                            : r.st === 'ok'
                            ? 'Published'
                            : 'Rejected'}
                        </span>
                        {r.st === 'pending' && (
                          <>
                            <button
                              type="button"
                              className="btn sm lime"
                              onClick={() => resolveStockRequest(r.id, 'ok')}
                            >
                              Approve &amp; publish
                            </button>
                            <button
                              type="button"
                              className="btn sm danger"
                              onClick={() => resolveStockRequest(r.id, 'no')}
                            >
                              Reject
                            </button>
                          </>
                        )}
                      </div>
                    )
                  })
              )}
            </div>
          )}

          {tab === 'Payouts' && (
            <div className="panel full">
              <div className="ph">
                <div className="ico">💸</div>
                <div>
                  <h2>Owner payment requests</h2>
                  <small>Settle completed order earnings for partner kitchens</small>
                </div>
                <span className="badge">
                  {payoutRequests.filter((p) => p.st === 'pending').length} pending
                </span>
              </div>
              {payoutRequests.length === 0 ? (
                <p style={{ color: 'var(--muted)' }}>No payment requests yet.</p>
              ) : (
                payoutRequests
                  .slice()
                  .reverse()
                  .map((p) => (
                    <div key={p.id} className="row">
                      <div className="t">
                        <b>{p.rest}</b> · {moneyInr(p.amount)}
                        <br />
                        <small>
                          {p.orders.join(', ')} · requested {p.at}
                          {p.paidAt ? ` · paid ${p.paidAt}` : ''}
                        </small>
                      </div>
                      <span className={`tg ${p.st === 'paid' ? '' : 'low'}`}>
                        {p.st === 'paid' ? 'Paid' : 'Pending'}
                      </span>
                      {p.st === 'pending' && (
                        <button
                          type="button"
                          className="btn sm lime"
                          onClick={() => markPayoutPaid(p.id)}
                        >
                          Mark as paid
                        </button>
                      )}
                    </div>
                  ))
              )}
            </div>
          )}
        </section>
      </main>

      {/* Live New Order Notification Cards */}
      <div className="nt-stack" aria-live="assertive">
        {popupAlerts.map((a) => (
          <div key={a.id} className="nt-card" role="alert">
            <div className="nt-top">
              <div className="nt-ico">
                <i />
                <i />
                <i />
                <OrderStatusIcon status="new" />
              </div>
              <div className="nt-t">
                <b>New order received!</b>
                <span>{a.id} · just now</span>
              </div>
              <span className="nt-new">NEW</span>
              <button
                className="nt-x"
                type="button"
                aria-label="Dismiss"
                onClick={() => dismissPopupAlert(a.id)}
              >
                ×
              </button>
            </div>
            <div className="nt-body">
              <span>
                <b>{a.cust}</b>
                <small>
                  {a.rest} · {a.items} item{a.items > 1 ? 's' : ''}
                </small>
              </span>
              <span className="nt-amt">
                {moneyInr(a.total)}
                <small>{a.pay}</small>
              </span>
            </div>
            <div className="nt-acts">
              <button
                className="btn sm lime"
                type="button"
                onClick={() => {
                  updateOrderStatus(a.id, 'prep')
                  dismissPopupAlert(a.id)
                }}
              >
                Accept order
              </button>
              <button
                className="btn sm ghost"
                type="button"
                onClick={() => {
                  switchTab('Orders')
                  setFilter('all')
                  dismissPopupAlert(a.id)
                  window.scrollTo({ top: 0, behavior: 'smooth' })
                }}
              >
                View
              </button>
            </div>
            <div
              className="nt-bar"
              style={{ '--d': '14s' }}
              onAnimationEnd={() => dismissPopupAlert(a.id)}
            />
          </div>
        ))}
      </div>

      <CancelOrderModal
        order={cancelTarget}
        onClose={() => setCancelTarget(null)}
        onConfirm={(id, reason, note) => {
          cancelOrder(id, reason, note)
          setCancelTarget(null)
        }}
      />

      <RefundModal
        order={refundTarget}
        usedCount={refundTarget ? getRefundEligibility(refundTarget).used : 0}
        refundLimit={refundLimit}
        onClose={() => setRefundTarget(null)}
        onConfirm={(order, reason) => {
          issueRefund(order, reason)
          setRefundTarget(null)
        }}
      />

      <ConfirmDeleteModal
        target={deleteTarget}
        busy={deleteBusy}
        onClose={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (!deleteTarget) return
          setDeleteBusy(true)
          try {
            if (deleteTarget.kind === 'restaurant') {
              await deleteRestaurant(deleteTarget.payload.id)
            } else if (deleteTarget.kind === 'category') {
              await deleteCategory(
                deleteTarget.payload._id || deleteTarget.payload.name,
                deleteTarget.payload.name
              )
            } else if (deleteTarget.kind === 'food') {
              await deleteMenuItem(
                deleteTarget.payload.restName,
                deleteTarget.payload.id,
                deleteTarget.payload.name
              )
            }
            setDeleteTarget(null)
          } finally {
            setDeleteBusy(false)
          }
        }}
      />

      {editRest && (
        <div
          className="cx-ov"
          onClick={(e) => !editRestBusy && e.target === e.currentTarget && setEditRest(null)}
          onKeyDown={(e) => !editRestBusy && e.key === 'Escape' && setEditRest(null)}
        >
          <div
            className="cx-box"
            role="dialog"
            aria-modal="true"
            aria-labelledby="editRestT"
            style={{ maxWidth: 560, maxHeight: '90vh', overflowY: 'auto' }}
          >
            <h3 id="editRestT">Edit Restaurant</h3>
            <p>Update details or replace the Cloudinary store photo.</p>
            <div className="form" style={{ gridTemplateColumns: '1fr' }}>
              <label>
                Restaurant name *
                <input
                  value={editRest.name}
                  onChange={(e) => {
                    setEditRest((prev) => ({ ...prev, name: e.target.value }))
                    setEditRestErr('')
                  }}
                  disabled={editRestBusy}
                />
              </label>
              <label>
                Category / Group
                <select
                  value={editRest.group}
                  onChange={(e) => setEditRest((prev) => ({ ...prev, group: e.target.value }))}
                  disabled={editRestBusy}
                >
                  {restaurantGroups.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Meta / Cuisine tag
                <input
                  value={editRest.meta}
                  onChange={(e) => setEditRest((prev) => ({ ...prev, meta: e.target.value }))}
                  disabled={editRestBusy}
                />
              </label>
              <label>
                Description
                <input
                  value={editRest.description}
                  onChange={(e) =>
                    setEditRest((prev) => ({ ...prev, description: e.target.value, note: e.target.value }))
                  }
                  disabled={editRestBusy}
                />
              </label>
              <label>
                Address
                <input
                  value={editRest.address}
                  onChange={(e) => setEditRest((prev) => ({ ...prev, address: e.target.value }))}
                  disabled={editRestBusy}
                />
              </label>
              <label>
                Phone number
                <input
                  value={editRest.phone}
                  onChange={(e) => setEditRest((prev) => ({ ...prev, phone: e.target.value }))}
                  disabled={editRestBusy}
                />
              </label>
              <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span>Open for orders</span>
                  <span className="sw">
                    <input
                      type="checkbox"
                      checked={editRest.open}
                      onChange={(e) => setEditRest((prev) => ({ ...prev, open: e.target.checked }))}
                      disabled={editRestBusy}
                    />
                    <i />
                  </span>
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span>Approved</span>
                  <span className="sw">
                    <input
                      type="checkbox"
                      checked={editRest.approved}
                      onChange={(e) =>
                        setEditRest((prev) => ({ ...prev, approved: e.target.checked }))
                      }
                      disabled={editRestBusy}
                    />
                    <i />
                  </span>
                </label>
              </div>
              <FoodImageUpload
                label="Restaurant image"
                folder="restaurants"
                value={editRest.image}
                publicId={editRest.imagePublicId}
                pendingFile={editRestFile}
                onFileSelect={setEditRestFile}
                onChange={(url) => setEditRest((prev) => ({ ...prev, image: url }))}
                onPublicIdChange={(pid) =>
                  setEditRest((prev) => ({ ...prev, imagePublicId: pid }))
                }
                disabled={editRestBusy}
              />
            </div>
            {editRestErr && (
              <div className="cx-err" style={{ display: 'block', marginBottom: 12 }} role="alert">
                {editRestErr}
              </div>
            )}
            <div className="cx-acts">
              <button
                className="btn ghost"
                type="button"
                disabled={editRestBusy}
                onClick={() => setEditRest(null)}
              >
                Cancel
              </button>
              <button
                className="btn lime"
                type="button"
                disabled={editRestBusy}
                onClick={async () => {
                  if (!editRest.name.trim() || editRest.name.trim().length < 2) {
                    setEditRestErr('Restaurant name must be at least 2 characters.')
                    return
                  }
                  setEditRestErr('')
                  setEditRestBusy(true)
                  let uploadedPublicId = ''
                  try {
                    const imgData = await prepareImageForSubmit(
                      editRestFile,
                      editRest.image,
                      editRest.imagePublicId,
                      'restaurants'
                    )
                    uploadedPublicId = imgData.uploadedPublicId
                    const res = await updateRestaurant(editRest.id, {
                      name: editRest.name.trim(),
                      group: editRest.group,
                      meta: editRest.meta.trim(),
                      description: editRest.description.trim(),
                      note: editRest.description.trim(),
                      address: editRest.address.trim(),
                      phone: editRest.phone.trim(),
                      open: editRest.open,
                      approved: editRest.approved,
                      image: imgData.image,
                      imagePublicId: imgData.imagePublicId,
                    })
                    if (res.ok) {
                      setEditRest(null)
                      setEditRestFile(null)
                    } else {
                      await cleanupFailedUpload(uploadedPublicId)
                      setEditRestErr(res.error || 'Failed to update restaurant.')
                    }
                  } catch (err) {
                    await cleanupFailedUpload(uploadedPublicId)
                    setEditRestErr(err?.message || 'Image upload failed.')
                  } finally {
                    setEditRestBusy(false)
                  }
                }}
              >
                {editRestBusy ? 'Saving…' : 'Save changes'}
              </button>
            </div>
          </div>
        </div>
      )}

      {editCat && (
        <div
          className="cx-ov"
          onClick={(e) => !editCatBusy && e.target === e.currentTarget && setEditCat(null)}
          onKeyDown={(e) => !editCatBusy && e.key === 'Escape' && setEditCat(null)}
        >
          <div
            className="cx-box"
            role="dialog"
            aria-modal="true"
            aria-labelledby="editCatT"
            style={{ maxWidth: 500, maxHeight: '90vh', overflowY: 'auto' }}
          >
            <h3 id="editCatT">Edit Category</h3>
            <p>Renaming a category automatically updates linked food items.</p>
            <div className="form" style={{ gridTemplateColumns: '1fr' }}>
              <label>
                Category name *
                <input
                  value={editCat.name}
                  onChange={(e) => {
                    setEditCat((prev) => ({ ...prev, name: e.target.value }))
                    setEditCatErr('')
                  }}
                  disabled={editCatBusy}
                />
              </label>
              <label>
                Emoji icon
                <input
                  value={editCat.emoji}
                  onChange={(e) => setEditCat((prev) => ({ ...prev, emoji: e.target.value }))}
                  disabled={editCatBusy}
                />
              </label>
              <label>
                Description
                <input
                  value={editCat.description}
                  onChange={(e) =>
                    setEditCat((prev) => ({ ...prev, description: e.target.value }))
                  }
                  disabled={editCatBusy}
                />
              </label>
              <FoodImageUpload
                label="Category image"
                folder="categories"
                value={editCat.image}
                publicId={editCat.imagePublicId}
                pendingFile={editCatFile}
                onFileSelect={setEditCatFile}
                onChange={(url) => setEditCat((prev) => ({ ...prev, image: url }))}
                onPublicIdChange={(pid) =>
                  setEditCat((prev) => ({ ...prev, imagePublicId: pid }))
                }
                disabled={editCatBusy}
              />
            </div>
            {editCatErr && (
              <div className="cx-err" style={{ display: 'block', marginBottom: 12 }} role="alert">
                {editCatErr}
              </div>
            )}
            <div className="cx-acts">
              <button
                className="btn ghost"
                type="button"
                disabled={editCatBusy}
                onClick={() => setEditCat(null)}
              >
                Cancel
              </button>
              <button
                className="btn lime"
                type="button"
                disabled={editCatBusy}
                onClick={async () => {
                  if (!editCat.name.trim()) {
                    setEditCatErr('Category name cannot be empty.')
                    return
                  }
                  setEditCatErr('')
                  setEditCatBusy(true)
                  let uploadedPublicId = ''
                  try {
                    const imgData = await prepareImageForSubmit(
                      editCatFile,
                      editCat.image,
                      editCat.imagePublicId,
                      'categories'
                    )
                    uploadedPublicId = imgData.uploadedPublicId
                    const res = await updateCategory(editCat._id || editCat.originalName, {
                      name: editCat.name.trim(),
                      emoji: editCat.emoji.trim() || '🍴',
                      description: editCat.description.trim(),
                      image: imgData.image,
                      imagePublicId: imgData.imagePublicId,
                    })
                    if (res.ok) {
                      setEditCat(null)
                      setEditCatFile(null)
                    } else {
                      await cleanupFailedUpload(uploadedPublicId)
                      setEditCatErr(res.error || 'Failed to update category.')
                    }
                  } catch (err) {
                    await cleanupFailedUpload(uploadedPublicId)
                    setEditCatErr(err?.message || 'Image upload failed.')
                  } finally {
                    setEditCatBusy(false)
                  }
                }}
              >
                {editCatBusy ? 'Saving…' : 'Save changes'}
              </button>
            </div>
          </div>
        </div>
      )}

      {editFood && (
        <div
          className="cx-ov"
          onClick={(e) => !editFoodBusy && e.target === e.currentTarget && setEditFood(null)}
          onKeyDown={(e) => !editFoodBusy && e.key === 'Escape' && setEditFood(null)}
        >
          <div
            className="cx-box"
            role="dialog"
            aria-modal="true"
            aria-labelledby="editFoodT"
            style={{ maxWidth: 560, maxHeight: '90vh', overflowY: 'auto' }}
          >
            <h3 id="editFoodT">Edit Food Item</h3>
            <p>Update pricing, stock, category, restaurant, or replace its Cloudinary image.</p>
            <div className="form" style={{ gridTemplateColumns: '1fr' }}>
              <label>
                Restaurant *
                <select
                  value={editFood.restName}
                  onChange={(e) => {
                    const nextRest = restaurants.find((r) => r.name === e.target.value)
                    setEditFood((prev) => ({
                      ...prev,
                      restName: e.target.value,
                      shopId: nextRest?.id ?? prev.shopId,
                    }))
                  }}
                  disabled={editFoodBusy}
                >
                  {restaurants.map((r) => (
                    <option key={r.id} value={r.name}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Category *
                {categories.length > 0 ? (
                  <select
                    value={editFood.category}
                    onChange={(e) => setEditFood((prev) => ({ ...prev, category: e.target.value }))}
                    disabled={editFoodBusy}
                  >
                    {categories.map((c) => (
                      <option key={c.name} value={c.name}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    value={editFood.category}
                    onChange={(e) => setEditFood((prev) => ({ ...prev, category: e.target.value }))}
                    disabled={editFoodBusy}
                  />
                )}
              </label>
              <label>
                Food name *
                <input
                  value={editFood.name}
                  onChange={(e) => {
                    setEditFood((prev) => ({ ...prev, name: e.target.value }))
                    setEditFoodErr('')
                  }}
                  disabled={editFoodBusy}
                />
              </label>
              <label>
                Description
                <input
                  value={editFood.desc}
                  onChange={(e) => setEditFood((prev) => ({ ...prev, desc: e.target.value }))}
                  disabled={editFoodBusy}
                />
              </label>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <label>
                  Price (₹) *
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={editFood.price}
                    onChange={(e) => {
                      setEditFood((prev) => ({ ...prev, price: e.target.value }))
                      setEditFoodErr('')
                    }}
                    disabled={editFoodBusy}
                  />
                </label>
                <label>
                  Stock quantity
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={editFood.qty}
                    onChange={(e) => setEditFood((prev) => ({ ...prev, qty: e.target.value }))}
                    disabled={editFoodBusy}
                  />
                </label>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: 12, alignItems: 'end' }}>
                <label>
                  Veg / Non-Veg
                  <select
                    value={editFood.diet}
                    onChange={(e) => setEditFood((prev) => ({ ...prev, diet: e.target.value }))}
                    disabled={editFoodBusy}
                  >
                    <option value="veg">Veg</option>
                    <option value="nonveg">Non-Veg</option>
                    <option value="unknown">Ask shop</option>
                  </select>
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, paddingBottom: 8 }}>
                  <span>Available</span>
                  <span className="sw">
                    <input
                      type="checkbox"
                      checked={editFood.available}
                      onChange={(e) =>
                        setEditFood((prev) => ({ ...prev, available: e.target.checked }))
                      }
                      disabled={editFoodBusy}
                    />
                    <i />
                  </span>
                </label>
              </div>
              <FoodImageUpload
                label="Food image"
                folder="foods"
                value={editFood.image}
                publicId={editFood.imagePublicId}
                pendingFile={editFoodFile}
                onFileSelect={setEditFoodFile}
                onChange={(url) => setEditFood((prev) => ({ ...prev, image: url }))}
                onPublicIdChange={(pid) =>
                  setEditFood((prev) => ({ ...prev, imagePublicId: pid }))
                }
                disabled={editFoodBusy}
              />
            </div>
            {editFoodErr && (
              <div className="cx-err" style={{ display: 'block', marginBottom: 12 }} role="alert">
                {editFoodErr}
              </div>
            )}
            <div className="cx-acts">
              <button
                className="btn ghost"
                type="button"
                disabled={editFoodBusy}
                onClick={() => setEditFood(null)}
              >
                Cancel
              </button>
              <button
                className="btn lime"
                type="button"
                disabled={editFoodBusy}
                onClick={async () => {
                  const p = parseFloat(editFood.price)
                  const q = parseInt(editFood.qty, 10)
                  if (!editFood.name.trim() || Number.isNaN(p) || p < 0) {
                    setEditFoodErr('Enter a valid food name and price.')
                    return
                  }
                  if (Number.isNaN(q) || q < 0) {
                    setEditFoodErr('Stock quantity must be 0 or greater.')
                    return
                  }
                  setEditFoodErr('')
                  setEditFoodBusy(true)
                  let uploadedPublicId = ''
                  try {
                    const imgData = await prepareImageForSubmit(
                      editFoodFile,
                      editFood.image,
                      editFood.imagePublicId,
                      'foods'
                    )
                    uploadedPublicId = imgData.uploadedPublicId
                    const targetRest = restaurants.find((r) => r.name === editFood.restName)
                    const res = await updateMenuItem(editFood.id, {
                      shopId: targetRest?.id ?? editFood.shopId,
                      restName: editFood.restName,
                      category: editFood.category,
                      name: editFood.name.trim(),
                      desc: editFood.desc.trim(),
                      price: p,
                      qty: q,
                      diet: editFood.diet,
                      available: editFood.available,
                      image: imgData.image,
                      imagePublicId: imgData.imagePublicId,
                    })
                    if (res.ok) {
                      setEditFood(null)
                      setEditFoodFile(null)
                    } else {
                      await cleanupFailedUpload(uploadedPublicId)
                      setEditFoodErr(res.error || 'Failed to update food item.')
                    }
                  } catch (err) {
                    await cleanupFailedUpload(uploadedPublicId)
                    setEditFoodErr(err?.message || 'Image upload failed.')
                  } finally {
                    setEditFoodBusy(false)
                  }
                }}
              >
                {editFoodBusy ? 'Saving…' : 'Save changes'}
              </button>
            </div>
          </div>
        </div>
      )}

      <LogoutModal
        open={logoutModalOpen}
        roleLabel="Admin"
        onStay={() => setLogoutModalOpen(false)}
        onConfirm={handleConfirmLogout}
      />

      <LogoutOverlay visible={loggingOut} />
    </div>
  )
}
