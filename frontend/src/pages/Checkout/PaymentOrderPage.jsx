import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useBtz } from '../../context/BtzContext'
import {
  ADDON_CATALOG,
  INITIAL_CHECKOUT_CART,
  SAVED_ADDRESSES,
  STATUS_LABELS,
  TRACKING_API_CONFIG,
  TRACKING_STAGES,
} from '../../data/initialStore'
import { getInitials, moneyInr, moneyUsd } from '../../utils/helpers'

const STEPPER_ITEMS = [
  { num: 1, title: 'Delivery & Cart', sub: 'Address & items' },
  { num: 2, title: 'Payment Mode', sub: 'Card, UPI or Cash' },
  { num: 3, title: 'Order Review', sub: 'Confirm total' },
  { num: 4, title: 'Live Tracking', sub: 'Real-time updates' },
]

const PLATFORM_MODULES = [
  { num: '1', label: 'Restaurants', to: '/' },
  { num: '2', label: 'Categories', to: '/categories' },
  { num: '3', label: 'Food Details', to: '/categories' },
  { num: '4', label: 'Cart & Checkout', to: '/checkout', active: true },
  { num: '5', label: 'Order Tracking', to: '/order-tracking', active: true },
  { num: '6', label: 'Customer Profile', to: '/profile' },
  { num: '7', label: 'My Orders', to: '/orders' },
  { num: '8', label: 'Owner Portal', to: '/login#owner' },
  { num: '9', label: 'Admin Portal', to: '/login#admin' },
]

const STATUS_TO_STAGE = {
  new: 1,
  prep: 2,
  way: 3,
  done: 4,
  cancel: 0,
}

export default function PaymentOrderPage({ initialMode = 'checkout' }) {
  const { orderId: routeOrderId } = useParams()
  const navigate = useNavigate()
  const {
    user,
    cart,
    updateCartQty,
    addToCart,
    loadSampleCheckoutCart,
    clearCart,
    orders,
    activeOrderId,
    setActiveOrderId,
    placeOrder,
    fees,
    methods,
    riders,
    showToast,
  } = useBtz()

  const [mode, setMode] = useState(initialMode)

  useEffect(() => {
    setMode(initialMode)
  }, [initialMode])

  useEffect(() => {
    if (routeOrderId) {
      setActiveOrderId(routeOrderId)
      setMode('tracking')
    }
  }, [routeOrderId, setActiveOrderId])

  // Determine currency display (INR for catalog items; USD only if standalone decimal demo items)
  const useInr = useMemo(() => {
    if (cart.length === 0) return true
    return cart.some((c) => c.shopId != null || Number(c.price) >= 25)
  }, [cart])

  const fmt = useCallbackFmt(useInr)

  // Customer address & contact pre-filled from signed-in user
  const [addressPreset, setAddressPreset] = useState('home')
  const [customerName, setCustomerName] = useState(user?.name || 'Aarav Rao')
  const [customerPhone, setCustomerPhone] = useState(
    user?.phone || '+91 98765 43210'
  )
  const [streetAddress, setStreetAddress] = useState(SAVED_ADDRESSES.home)
  const [deliveryInstructions, setDeliveryInstructions] = useState(
    'Ring bell once and leave at the main lobby reception desk.'
  )
  const [deliverySpeed, setDeliverySpeed] = useState('standard')

  useEffect(() => {
    if (user?.name) setCustomerName(user.name)
    if (user?.phone) setCustomerPhone(user.phone)
  }, [user])

  // Promo & Tip
  const [promoInput, setPromoInput] = useState('')
  const [appliedPromo, setAppliedPromo] = useState('')
  const [promoMsg, setPromoMsg] = useState(null)
  const [tipAmount, setTipAmount] = useState(useInr ? 20 : 3)
  const [termsAccepted, setTermsAccepted] = useState(true)

  // Payment method states synchronized with Admin methods config
  const enabledMap = useMemo(() => {
    const map = {}
    methods.forEach((m) => {
      map[m.name.toLowerCase()] = m.on
    })
    return map
  }, [methods])

  const [paymentTab, setPaymentTab] = useState('card')
  const [cardNumber, setCardNumber] = useState('4242 4242 4242 4242')
  const [cardExpiry, setCardExpiry] = useState('08 / 29')
  const [cardCvv, setCardCvv] = useState('842')
  const [cardName, setCardName] = useState(user?.name || 'Aarav Rao')
  const [saveTestCard, setSaveTestCard] = useState(true)
  const [walletChoice, setWalletChoice] = useState('upi')
  const [walletHandle, setWalletHandle] = useState('aarav@okhdfcbank')
  const [codNote, setCodNote] = useState('Exact cash ready')

  const [checkoutError, setCheckoutError] = useState('')
  const [processingPay, setProcessingPay] = useState(false)
  const [modalOpen, setModalOpen] = useState(false)

  // Totals
  const subtotal = useMemo(
    () => cart.reduce((sum, i) => sum + Number(i.price || 0) * i.qty, 0),
    [cart]
  )

  const deliveryFee = useMemo(() => {
    if (cart.length === 0) return 0
    if (appliedPromo === 'FREEDEL') return 0
    const base = useInr ? Number(fees.delivery ?? 30) : 2.99
    const priorityAdd = deliverySpeed === 'priority' ? (useInr ? 25 : 2.0) : 0
    return base + priorityAdd
  }, [cart.length, appliedPromo, useInr, fees.delivery, deliverySpeed])

  const discount = useMemo(() => {
    if (appliedPromo === 'BYTZO20') return +(subtotal * 0.2).toFixed(2)
    return 0
  }, [appliedPromo, subtotal])

  const gstRate = (Number(fees.gst ?? 5) || 5) / 100
  const taxes = useMemo(
    () => +((Math.max(0, subtotal - discount) * gstRate).toFixed(2)),
    [subtotal, discount, gstRate]
  )

  const effectiveTip = cart.length > 0 ? Number(tipAmount || 0) : 0
  const grandTotal = useMemo(
    () => +(Math.max(0, subtotal - discount) + deliveryFee + taxes + effectiveTip).toFixed(2),
    [subtotal, discount, deliveryFee, taxes, effectiveTip]
  )

  const restaurantTitle = useMemo(() => {
    const names = Array.from(
      new Set(cart.map((c) => c.rest).filter(Boolean))
    )
    if (names.length === 0) return 'Saffron & Sprout Kitchen'
    if (names.length === 1) return names[0]
    return `${names[0]} + ${names.length - 1} more`
  }, [cart])

  const handleSelectAddress = (preset) => {
    setAddressPreset(preset)
    if (preset === 'home') setStreetAddress(SAVED_ADDRESSES.home)
    else if (preset === 'office') setStreetAddress(SAVED_ADDRESSES.office)
    else setStreetAddress('')
  }

  const applyPromoCode = (code) => {
    const c = String(code || promoInput).trim().toUpperCase()
    setPromoInput(c)
    if (!c) {
      setAppliedPromo('')
      setPromoMsg({ type: 'error', text: 'Enter BYTZO20 or FREEDEL to apply a promo.' })
      return
    }
    if (c === 'BYTZO20') {
      setAppliedPromo('BYTZO20')
      setPromoMsg({ type: 'success', text: 'BYTZO20 applied — 20% off your food subtotal.' })
    } else if (c === 'FREEDEL') {
      setAppliedPromo('FREEDEL')
      setPromoMsg({ type: 'success', text: 'FREEDEL applied — Standard delivery fee waived.' })
    } else {
      setAppliedPromo('')
      setPromoMsg({
        type: 'error',
        text: `Unknown promo "${c}". Try BYTZO20 or FREEDEL.`,
      })
    }
  }

  const applyPresetCard = (type) => {
    if (type === 'visa') {
      setCardNumber('4242 4242 4242 4242')
      setCardExpiry('08 / 29')
      setCardCvv('842')
      showToast('Loaded Visa Test Approval preset')
    } else if (type === 'mastercard') {
      setCardNumber('5555 4444 3333 2222')
      setCardExpiry('11 / 28')
      setCardCvv('411')
      showToast('Loaded Mastercard Test preset')
    } else {
      setCardNumber('4000 0000 0000 0002')
      setCardExpiry('02 / 27')
      setCardCvv('999')
      showToast('Loaded Test Decline preset (0002)')
    }
  }

  const handlePlaceOrder = () => {
    setCheckoutError('')
    if (cart.length === 0) {
      setCheckoutError('Your cart is empty. Add dishes or load the sample cart first.')
      return
    }
    if (!customerName.trim() || !customerPhone.trim() || !streetAddress.trim()) {
      setCheckoutError('Please complete your name, phone number, and delivery street address.')
      return
    }
    if (!termsAccepted) {
      setCheckoutError('Please accept the Bytzo test-mode checkout terms to proceed.')
      return
    }

    if (useInr && Number(fees.min || 0) > 0 && subtotal < Number(fees.min)) {
      setCheckoutError(
        `Minimum order subtotal is ${moneyInr(fees.min)}. Add ${moneyInr(
          fees.min - subtotal
        )} more to place order.`
      )
      return
    }

    if (paymentTab === 'card' && enabledMap.cards === false) {
      setCheckoutError('Card payments are currently disabled by Admin.')
      return
    }
    if (paymentTab === 'wallet' && walletChoice === 'upi' && enabledMap.upi === false) {
      setCheckoutError('UPI payments are currently disabled by Admin.')
      return
    }
    if (paymentTab === 'cod') {
      if (enabledMap['cash on delivery'] === false) {
        setCheckoutError('Cash on Delivery is currently disabled by Admin.')
        return
      }
      if (useInr && Number(fees.cod || 0) > 0 && grandTotal > Number(fees.cod)) {
        setCheckoutError(
          `Cash on Delivery max limit is ${moneyInr(fees.cod)}. Please choose Card or UPI.`
        )
        return
      }
    }

    if (paymentTab === 'card') {
      const digits = cardNumber.replace(/\D/g, '')
      if (digits.length < 12) {
        setCheckoutError('Enter a valid 16-digit test card number.')
        return
      }
      if (digits.endsWith('0002')) {
        setCheckoutError(
          'Test Card Declined (4000...0002 simulates a bank decline). Switch preset or use UPI.'
        )
        return
      }
    }

    setProcessingPay(true)
    setTimeout(() => {
      const payLabel =
        paymentTab === 'card'
          ? 'Card'
          : paymentTab === 'wallet'
            ? walletChoice === 'upi'
              ? 'UPI'
              : 'Wallets'
            : 'Cash on Delivery'

      const methodLabel =
        paymentTab === 'card'
          ? `Visa / Card •••• ${cardNumber.replace(/\D/g, '').slice(-4) || '4242'}`
          : paymentTab === 'wallet'
            ? `${walletChoice.toUpperCase()} (${walletHandle})`
            : `Cash on Delivery (${codNote})`

      const totalQty = cart.reduce((s, i) => s + i.qty, 0)
      const created = placeOrder({
        cust: customerName.trim(),
        custEmail: user?.email || '',
        custPhone: customerPhone.trim(),
        address: streetAddress.trim(),
        rest: restaurantTitle,
        items: totalQty,
        lines: cart.map((i) => `${i.name} ×${i.qty}`).join(', '),
        lineItems: cart.map((i) => ({ ...i })),
        total: grandTotal,
        pay: payLabel,
        methodLabel,
        paymentBadge:
          paymentTab === 'cod' ? 'COD CONFIRMED (TEST MODE)' : 'PAID (TEST MODE)',
      })

      setProcessingPay(false)
      clearCart()
      setModalOpen(true)
      showToast(`Order ${created.id} placed!`)
    }, 650)
  }

  // Active order for Live Tracking tab
  const trackedOrder = useMemo(() => {
    const found = orders.find((o) => o.id === activeOrderId)
    return found || orders[0] || null
  }, [orders, activeOrderId])

  const [simStageOverride, setSimStageOverride] = useState(null)

  useEffect(() => {
    setSimStageOverride(null)
  }, [trackedOrder?.id, trackedOrder?.status])

  const effectiveStageIndex = useMemo(() => {
    if (!trackedOrder) return 0
    if (trackedOrder.status === 'cancel') return -1
    const fromStatus =
      trackedOrder.stageIndex != null
        ? trackedOrder.stageIndex
        : STATUS_TO_STAGE[trackedOrder.status] ?? 1
    if (simStageOverride != null) return Math.max(fromStatus, simStageOverride)
    return fromStatus
  }, [trackedOrder, simStageOverride])

  const currentStageMeta =
    effectiveStageIndex >= 0
      ? TRACKING_STAGES[Math.min(effectiveStageIndex, TRACKING_STAGES.length - 1)]
      : null

  const assignedRider = useMemo(() => {
    if (!trackedOrder) return null
    return (
      riders.find((r) => r.order === trackedOrder.id || r.name === trackedOrder.rider) ||
      null
    )
  }, [riders, trackedOrder])

  const activeStepperIdx = mode === 'tracking' ? 4 : processingPay ? 3 : cart.length ? 2 : 1

  const isOrderInr = trackedOrder ? Number(trackedOrder.total) >= 25 : true
  const fmtOrder = (v) => (isOrderInr ? moneyInr(v) : moneyUsd(v))

  return (
    <div className="bz-order-scope">
      <header className="bytzo-header">
        <div className="bytzo-header-inner">
          <Link className="bytzo-brand" to="/">
            <span className="bytzo-logo-badge">
              <svg
                className="bytzo-logo-svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="#fff"
                strokeWidth="2.4"
              >
                <path d="M5 7h14l-1.5 11h-11z" />
                <path d="M9 7V5a3 3 0 0 1 6 0v2" />
              </svg>
            </span>
            <div>
              <strong>Bytzo</strong>
              <span className="bytzo-brand-tag">TEST ORDER &amp; TRACKING</span>
            </div>
          </Link>

          <nav className="bytzo-nav" aria-label="Primary checkout navigation">
            <Link className="nav-pill" to="/">
              Restaurants
            </Link>
            <Link className="nav-pill" to="/categories">
              Categories
            </Link>
            <button
              type="button"
              className={`nav-pill${mode === 'checkout' ? ' active' : ''}`}
              onClick={() => setMode('checkout')}
            >
              Checkout &amp; Pay
            </button>
            <button
              type="button"
              className={`nav-pill${mode === 'tracking' ? ' active' : ''}`}
              onClick={() => setMode('tracking')}
            >
              Order Tracking
            </button>
            <Link className="nav-pill" to="/orders">
              My Orders
            </Link>
          </nav>

          <div className="header-actions">
            <span className="test-mode-pill">
              <span className="pulse-dot" />
              SANDBOX ACTIVE
            </span>
            <Link
              to={user ? '/profile' : '/login'}
              className="customer-chip"
              style={{ textDecoration: 'none' }}
            >
              <span className="customer-avatar">
                {getInitials(user?.name || customerName)}
              </span>
              <span>{user ? user.name : 'Sign in'}</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="bytzo-main">
        <section className="hero-banner">
          <div className="hero-banner-text">
            <h1>
              {mode === 'checkout'
                ? 'Fast, Secure Checkout & Test Payment'
                : 'Live Order Tracking & Delivery Receipt'}
            </h1>
            <p>
              {mode === 'checkout'
                ? 'Review your cart items, choose your payment mode, apply promos, and place your Bytzo order.'
                : 'Real-time order updates synced with the Restaurant Owner and Admin dispatch desks.'}
            </p>
          </div>

          <div className="hero-mode-switch">
            <button
              type="button"
              className={`mode-tab-btn${mode === 'checkout' ? ' active' : ''}`}
              onClick={() => setMode('checkout')}
            >
              1. Checkout ({cart.reduce((s, i) => s + i.qty, 0)})
            </button>
            <button
              type="button"
              className={`mode-tab-btn${mode === 'tracking' ? ' active' : ''}`}
              onClick={() => setMode('tracking')}
            >
              2. Track Order ({orders.length})
            </button>
          </div>
        </section>

        <section className="checkout-stepper" aria-label="Checkout progress">
          {STEPPER_ITEMS.map((st) => {
            const cls =
              st.num < activeStepperIdx
                ? 'step-card completed'
                : st.num === activeStepperIdx
                  ? 'step-card active'
                  : 'step-card'
            return (
              <div key={st.num} className={cls}>
                <span className="step-num">{st.num < activeStepperIdx ? '✓' : st.num}</span>
                <div className="step-info">
                  <strong>{st.title}</strong>
                  <span>{st.sub}</span>
                </div>
              </div>
            )
          })}
        </section>

        {mode === 'checkout' ? (
          <div className="checkout-grid">
            <div>
              {/* Delivery Address */}
              <div className="card">
                <div className="card-header">
                  <div className="card-title-group">
                    <span className="card-icon">📍</span>
                    <div>
                      <h2 className="card-title">Delivery Details</h2>
                      <p className="card-subtitle">Where should the Bytzo rider deliver?</p>
                    </div>
                  </div>
                  <span className="badge-soft">Verified Area</span>
                </div>

                <div className="option-grid">
                  {[
                    { key: 'home', title: 'Home', addr: SAVED_ADDRESSES.home },
                    { key: 'office', title: 'Office', addr: SAVED_ADDRESSES.office },
                    { key: 'custom', title: 'Custom', addr: 'Enter another address' },
                  ].map((opt) => (
                    <button
                      key={opt.key}
                      type="button"
                      className={`select-tile${addressPreset === opt.key ? ' selected' : ''}`}
                      onClick={() => handleSelectAddress(opt.key)}
                    >
                      <div className="select-tile-top">
                        <strong>{opt.title}</strong>
                      </div>
                      <span>{opt.addr}</span>
                    </button>
                  ))}
                </div>

                <div className="form-grid" style={{ marginTop: 14 }}>
                  <div className="form-field">
                    <label className="form-label">Customer Name</label>
                    <input
                      className="form-input"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="Full name"
                    />
                  </div>
                  <div className="form-field">
                    <label className="form-label">Mobile Number</label>
                    <input
                      className="form-input"
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="+91 98765 43210"
                    />
                  </div>
                  <div className="form-field full">
                    <label className="form-label">Street Address &amp; Landmark</label>
                    <input
                      className="form-input"
                      value={streetAddress}
                      onChange={(e) => setStreetAddress(e.target.value)}
                      placeholder="House / Flat No., Street, Area"
                    />
                  </div>
                  <div className="form-field full">
                    <label className="form-label">Delivery Instructions (optional)</label>
                    <textarea
                      className="form-textarea"
                      rows={2}
                      value={deliveryInstructions}
                      onChange={(e) => setDeliveryInstructions(e.target.value)}
                    />
                  </div>
                </div>
              </div>

              {/* Delivery Speed */}
              <div className="card">
                <div className="card-header">
                  <div className="card-title-group">
                    <span className="card-icon green">⚡</span>
                    <div>
                      <h2 className="card-title">Delivery Option</h2>
                      <p className="card-subtitle">Choose delivery priority</p>
                    </div>
                  </div>
                </div>

                <div className="option-grid two-col">
                  <button
                    type="button"
                    className={`select-tile${deliverySpeed === 'standard' ? ' selected' : ''}`}
                    onClick={() => setDeliverySpeed('standard')}
                  >
                    <div className="select-tile-top">
                      <strong>Standard Delivery (25–30 mins)</strong>
                      <span className="tile-price">
                        {useInr ? moneyInr(fees.delivery) : '$2.99'}
                      </span>
                    </div>
                    <span>Regular insulated partner route</span>
                  </button>

                  <button
                    type="button"
                    className={`select-tile${deliverySpeed === 'priority' ? ' selected' : ''}`}
                    onClick={() => setDeliverySpeed('priority')}
                  >
                    <div className="select-tile-top">
                      <strong>Priority Direct (15–20 mins)</strong>
                      <span className="tile-price">
                        {useInr
                          ? moneyInr(Number(fees.delivery) + 25)
                          : '$4.99'}
                      </span>
                    </div>
                    <span>Dedicated direct pickup &amp; drop</span>
                  </button>
                </div>
              </div>

              {/* Payment Method */}
              <div className="card">
                <div className="card-header">
                  <div className="card-title-group">
                    <span className="card-icon">💳</span>
                    <div>
                      <h2 className="card-title">Payment Method</h2>
                      <p className="card-subtitle">
                        Synced with Admin enabled methods (Test Mode — no real charge)
                      </p>
                    </div>
                  </div>
                  <span className="badge-green">256-bit Sandbox</span>
                </div>

                <div className="payment-tabs">
                  <button
                    type="button"
                    className={`payment-tab${paymentTab === 'card' ? ' active' : ''}`}
                    onClick={() => setPaymentTab('card')}
                  >
                    <span className="payment-tab-title">Card</span>
                    <span className="payment-tab-sub">
                      {enabledMap.cards === false ? 'Disabled by Admin' : 'Visa / Mastercard'}
                    </span>
                  </button>
                  <button
                    type="button"
                    className={`payment-tab${paymentTab === 'wallet' ? ' active' : ''}`}
                    onClick={() => setPaymentTab('wallet')}
                  >
                    <span className="payment-tab-title">UPI / Wallet</span>
                    <span className="payment-tab-sub">
                      {enabledMap.upi === false ? 'UPI Disabled' : 'GPay / PhonePe / Paytm'}
                    </span>
                  </button>
                  <button
                    type="button"
                    className={`payment-tab${paymentTab === 'cod' ? ' active' : ''}`}
                    onClick={() => setPaymentTab('cod')}
                  >
                    <span className="payment-tab-title">Cash on Delivery</span>
                    <span className="payment-tab-sub">
                      {enabledMap['cash on delivery'] === false
                        ? 'Disabled by Admin'
                        : `Up to ${moneyInr(fees.cod)}`}
                    </span>
                  </button>
                </div>

                <div className="payment-panel">
                  {paymentTab === 'card' && (
                    <>
                      <div className="test-sandbox-notice">
                        <div className="test-sandbox-top">
                          <div>
                            <strong>Test Card Quick Presets</strong>
                            <p>Load approval or simulated decline cards:</p>
                          </div>
                        </div>
                        <div className="test-preset-row">
                          <button
                            type="button"
                            className="preset-btn"
                            onClick={() => applyPresetCard('visa')}
                          >
                            Visa •••• 4242 (Approve)
                          </button>
                          <button
                            type="button"
                            className="preset-btn"
                            onClick={() => applyPresetCard('mastercard')}
                          >
                            Mastercard •••• 2222
                          </button>
                          <button
                            type="button"
                            className="preset-btn decline"
                            onClick={() => applyPresetCard('decline')}
                          >
                            •••• 0002 (Decline Test)
                          </button>
                        </div>
                      </div>

                      <div className="form-grid" style={{ marginTop: 14 }}>
                        <div className="form-field full">
                          <label className="form-label">Card Number</label>
                          <input
                            className="form-input"
                            value={cardNumber}
                            onChange={(e) => setCardNumber(e.target.value)}
                            maxLength={22}
                          />
                        </div>
                        <div className="form-field">
                          <label className="form-label">Expiry (MM / YY)</label>
                          <input
                            className="form-input"
                            value={cardExpiry}
                            onChange={(e) => setCardExpiry(e.target.value)}
                          />
                        </div>
                        <div className="form-field">
                          <label className="form-label">CVV</label>
                          <input
                            className="form-input"
                            type="password"
                            value={cardCvv}
                            onChange={(e) => setCardCvv(e.target.value)}
                            maxLength={4}
                          />
                        </div>
                        <div className="form-field full">
                          <label className="form-label">Name on Card</label>
                          <input
                            className="form-input"
                            value={cardName}
                            onChange={(e) => setCardName(e.target.value)}
                          />
                        </div>
                      </div>
                      <label className="checkbox-row">
                        <input
                          type="checkbox"
                          checked={saveTestCard}
                          onChange={(e) => setSaveTestCard(e.target.checked)}
                        />
                        <span>Save test card token for future Bytzo orders</span>
                      </label>
                    </>
                  )}

                  {paymentTab === 'wallet' && (
                    <div className="wallet-box">
                      <div className="wallet-balance">
                        <strong>Instant UPI &amp; Wallet</strong>
                        <span>No convenience fee</span>
                      </div>
                      <div className="form-grid" style={{ marginTop: 12 }}>
                        <div className="form-field">
                          <label className="form-label">Provider</label>
                          <select
                            className="form-select"
                            value={walletChoice}
                            onChange={(e) => setWalletChoice(e.target.value)}
                          >
                            <option value="upi">UPI (Google Pay / PhonePe / BHIM)</option>
                            <option value="paytm">Paytm Wallet</option>
                            <option value="amazon">Amazon Pay Wallet</option>
                          </select>
                        </div>
                        <div className="form-field">
                          <label className="form-label">UPI ID / Wallet Number</label>
                          <input
                            className="form-input"
                            value={walletHandle}
                            onChange={(e) => setWalletHandle(e.target.value)}
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {paymentTab === 'cod' && (
                    <div className="wallet-box">
                      <div className="wallet-balance">
                        <strong>Cash on Delivery (Max {moneyInr(fees.cod)})</strong>
                        <span>Pay delivery partner on arrival</span>
                      </div>
                      <div className="form-field" style={{ marginTop: 12 }}>
                        <label className="form-label">Cash Change Preference</label>
                        <select
                          className="form-select"
                          value={codNote}
                          onChange={(e) => setCodNote(e.target.value)}
                        >
                          <option value="Exact cash ready">I have exact cash ready</option>
                          <option value="Change needed for ₹500">Change needed for ₹500</option>
                          <option value="Pay via rider QR on door">
                            Pay via rider UPI QR at doorstep
                          </option>
                        </select>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Right Sticky Order Summary */}
            <aside className="summary-sticky">
              <div className="card">
                <div className="restaurant-summary-bar">
                  <div className="restaurant-emblem">🍽️</div>
                  <div className="restaurant-meta">
                    <strong>{restaurantTitle}</strong>
                    <span>
                      {cart.reduce((s, i) => s + i.qty, 0)} items in order
                    </span>
                  </div>
                  <Link
                    to="/"
                    className="btn-secondary"
                    style={{ textDecoration: 'none', padding: '6px 12px', fontSize: 12 }}
                  >
                    + Add Food
                  </Link>
                </div>

                {cart.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: '22px 10px' }}>
                    <p style={{ color: 'var(--bytzo-muted)', marginBottom: 14 }}>
                      Your cart is currently empty. Add dishes from Restaurants or load the
                      sample Bytzo meal cart to test checkout.
                    </p>
                    <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        className="btn-green"
                        onClick={() => {
                          loadSampleCheckoutCart()
                          setTipAmount(3)
                        }}
                      >
                        Load Sample Cart ({INITIAL_CHECKOUT_CART.length} items)
                      </button>
                      <Link
                        to="/categories"
                        className="btn-secondary"
                        style={{ textDecoration: 'none' }}
                      >
                        Browse Menu
                      </Link>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="cart-list">
                      {cart.map((item) => (
                        <div key={item.id} className="cart-item">
                          <div className="cart-item-left">
                            <span className="cart-item-icon">{item.icon || '🍽️'}</span>
                            <div className="cart-item-info">
                              <strong>{item.name}</strong>
                              <span>{item.note || item.rest || 'Freshly prepared'}</span>
                            </div>
                          </div>
                          <div className="cart-item-right">
                            <div className="qty-control">
                              <button
                                type="button"
                                className="qty-btn"
                                onClick={() => updateCartQty(item.id, -1)}
                              >
                                −
                              </button>
                              <span className="qty-value">{item.qty}</span>
                              <button
                                type="button"
                                className="qty-btn"
                                onClick={() => updateCartQty(item.id, 1)}
                              >
                                +
                              </button>
                            </div>
                            <span className="cart-item-price">
                              {fmt(item.price * item.qty)}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="addon-strip">
                      <div className="addon-strip-title">Quick Add-ons</div>
                      <div className="addon-buttons">
                        {Object.values(ADDON_CATALOG).map((addon) => (
                          <button
                            key={addon.id}
                            type="button"
                            className="addon-btn"
                            onClick={() => {
                              const scaledPrice = useInr
                                ? Math.round(addon.price * 25)
                                : addon.price
                              addToCart({
                                ...addon,
                                price: scaledPrice,
                                rest: restaurantTitle,
                              })
                            }}
                          >
                            {addon.icon} + {addon.name}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="promo-row">
                      <input
                        className="form-input"
                        value={promoInput}
                        onChange={(e) => setPromoInput(e.target.value)}
                        placeholder="Promo code (BYTZO20 / FREEDEL)"
                      />
                      <button
                        type="button"
                        className="btn-secondary"
                        onClick={() => applyPromoCode()}
                      >
                        Apply
                      </button>
                    </div>
                    <div className="promo-chips">
                      <button
                        type="button"
                        className="promo-chip"
                        onClick={() => applyPromoCode('BYTZO20')}
                      >
                        BYTZO20 (20% Off)
                      </button>
                      <button
                        type="button"
                        className="promo-chip"
                        onClick={() => applyPromoCode('FREEDEL')}
                      >
                        FREEDEL (Free Delivery)
                      </button>
                    </div>

                    {promoMsg && (
                      <div className={`alert-box ${promoMsg.type}`}>{promoMsg.text}</div>
                    )}

                    <div className="tip-section">
                      <div className="tip-header">
                        <span>Delivery Partner Tip</span>
                        <strong>{fmt(effectiveTip)}</strong>
                      </div>
                      <div className="tip-pills">
                        {(useInr ? [0, 20, 30, 50] : [0, 2, 3, 5]).map((val) => (
                          <button
                            key={val}
                            type="button"
                            className={`tip-pill${Number(tipAmount) === val ? ' active' : ''}`}
                            onClick={() => setTipAmount(val)}
                          >
                            {val === 0 ? 'None' : fmt(val)}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="totals-list">
                      <div className="total-line">
                        <span>Item Subtotal</span>
                        <span>{fmt(subtotal)}</span>
                      </div>
                      {discount > 0 && (
                        <div className="total-line discount">
                          <span>Promo ({appliedPromo})</span>
                          <span>−{fmt(discount)}</span>
                        </div>
                      )}
                      <div className="total-line">
                        <span>Delivery Fee</span>
                        <span>{deliveryFee === 0 ? 'FREE' : fmt(deliveryFee)}</span>
                      </div>
                      <div className="total-line">
                        <span>GST ({fees.gst ?? 5}%)</span>
                        <span>{fmt(taxes)}</span>
                      </div>
                      <div className="total-line">
                        <span>Rider Tip</span>
                        <span>{fmt(effectiveTip)}</span>
                      </div>
                      <div className="total-line grand">
                        <span>Total Payable</span>
                        <span>{fmt(grandTotal)}</span>
                      </div>
                    </div>
                  </>
                )}

                <label className="checkbox-row">
                  <input
                    type="checkbox"
                    checked={termsAccepted}
                    onChange={(e) => setTermsAccepted(e.target.checked)}
                  />
                  <span>I understand this places a live test order in the Bytzo platform</span>
                </label>

                {checkoutError && (
                  <div className="alert-box error">{checkoutError}</div>
                )}

                <button
                  type="button"
                  className="btn-pay-primary"
                  disabled={processingPay || cart.length === 0}
                  onClick={handlePlaceOrder}
                >
                  {processingPay ? (
                    <>
                      <span className="spinner" /> Processing Test Payment…
                    </>
                  ) : paymentTab === 'cod' ? (
                    `Place COD Order • ${fmt(grandTotal)}`
                  ) : (
                    `Pay & Place Order • ${fmt(grandTotal)}`
                  )}
                </button>

                <div className="secure-footnote">
                  🔒 Protected Bytzo Sandbox Checkout • Syncs live to Owner &amp; Admin
                </div>
              </div>
            </aside>
          </div>
        ) : (
          <div className="tracking-layout">
            <div>
              {orders.length > 1 && (
                <div className="card" style={{ marginBottom: 16 }}>
                  <div className="card-header" style={{ marginBottom: 10 }}>
                    <div>
                      <h2 className="card-title">Select Order to Track</h2>
                      <p className="card-subtitle">
                        Status reflects Admin &amp; Owner actions in real time
                      </p>
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    {orders.slice(0, 8).map((o) => (
                      <button
                        key={o.id}
                        type="button"
                        className={`tip-pill${trackedOrder?.id === o.id ? ' active' : ''}`}
                        onClick={() => setActiveOrderId(o.id)}
                      >
                        {o.id} • {STATUS_LABELS[o.status] || o.status}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {trackedOrder ? (
                <div className="card">
                  <div className="order-status-hero">
                    <div>
                      <span className="order-id-pill">
                        ORDER {trackedOrder.id} • {trackedOrder.rest}
                      </span>
                      <h2>
                        {trackedOrder.status === 'cancel'
                          ? 'Order Cancelled'
                          : currentStageMeta?.headline || 'Order Tracked'}
                      </h2>
                      <p>
                        {trackedOrder.status === 'cancel'
                          ? trackedOrder.cancelReason || 'This order was cancelled.'
                          : currentStageMeta?.subline}
                      </p>
                    </div>
                    <div className="eta-box">
                      <span>Estimated Arrival</span>
                      <strong>
                        {trackedOrder.status === 'cancel'
                          ? 'Cancelled'
                          : currentStageMeta?.eta || '25 mins'}
                      </strong>
                    </div>
                  </div>

                  {trackedOrder.status !== 'cancel' && (
                    <>
                      <div className="tracker-steps">
                        {TRACKING_STAGES.map((st, idx) => {
                          const cls =
                            idx < effectiveStageIndex
                              ? 'tracker-step done'
                              : idx === effectiveStageIndex
                                ? 'tracker-step current'
                                : 'tracker-step'
                          return (
                            <div key={st.key} className={cls}>
                              <span className="tracker-dot">
                                {idx < effectiveStageIndex ? '✓' : idx + 1}
                              </span>
                              <div className="tracker-content">
                                <strong>{st.title}</strong>
                                <span>{st.desc}</span>
                              </div>
                              <span className="tracker-time">
                                {idx <= effectiveStageIndex ? st.time : 'Pending'}
                              </span>
                            </div>
                          )
                        })}
                      </div>

                      <div className="tracker-controls">
                        <button
                          type="button"
                          className="btn-green"
                          disabled={effectiveStageIndex >= TRACKING_STAGES.length - 1}
                          onClick={() =>
                            setSimStageOverride((s) =>
                              Math.min(TRACKING_STAGES.length - 1, (s ?? effectiveStageIndex) + 1)
                            )
                          }
                        >
                          Simulate Next Stage →
                        </button>
                        <button
                          type="button"
                          className="btn-secondary"
                          onClick={() => setSimStageOverride(null)}
                        >
                          Sync with Live Kitchen State
                        </button>
                      </div>
                    </>
                  )}

                  {TRACKING_API_CONFIG.apiBase === '' && (
                    <div className="alert-box" style={{ marginTop: 14 }}>
                      Local tracking mode: live updates sync via Bytzo browser state with Owner
                      &amp; Admin dashboards (no external tracking API configured).
                    </div>
                  )}
                </div>
              ) : (
                <div className="card">
                  <p>No active orders found yet.</p>
                </div>
              )}
            </div>

            {trackedOrder && (
              <aside className="summary-sticky">
                <div className="card">
                  <div className="courier-card">
                    <span className="courier-avatar">🛵</span>
                    <div className="courier-info">
                      <strong>
                        {assignedRider?.name || trackedOrder.rider || 'Maya Lin (Assigned Soon)'}
                      </strong>
                      <span>
                        {assignedRider
                          ? `${assignedRider.phone} • Partner ${assignedRider.id}`
                          : 'Bytzo Delivery Partner'}
                      </span>
                    </div>
                  </div>

                  <div className="receipt-meta-grid">
                    <div className="receipt-meta-item">
                      <span>Order ID</span>
                      <strong>{trackedOrder.id}</strong>
                    </div>
                    <div className="receipt-meta-item">
                      <span>Payment Status</span>
                      <strong>{trackedOrder.paymentBadge || trackedOrder.pay}</strong>
                    </div>
                    <div className="receipt-meta-item">
                      <span>Transaction Ref</span>
                      <strong>{trackedOrder.txnId || 'TXN_TEST_DEMO'}</strong>
                    </div>
                    <div className="receipt-meta-item">
                      <span>Total Paid</span>
                      <strong>{fmtOrder(trackedOrder.total)}</strong>
                    </div>
                  </div>

                  <div style={{ marginTop: 14 }}>
                    <strong style={{ fontSize: 13 }}>Items Summary</strong>
                    <p style={{ fontSize: 13, color: 'var(--bytzo-muted)', marginTop: 4 }}>
                      {trackedOrder.lines || `${trackedOrder.items} items`}
                    </p>
                  </div>

                  <div style={{ marginTop: 16, display: 'flex', gap: 10 }}>
                    <Link
                      to="/orders"
                      className="btn-secondary"
                      style={{ textDecoration: 'none', flex: 1, textAlign: 'center' }}
                    >
                      All My Orders
                    </Link>
                    <Link
                      to="/"
                      className="btn-green"
                      style={{ textDecoration: 'none', flex: 1, textAlign: 'center' }}
                    >
                      Order More
                    </Link>
                  </div>
                </div>
              </aside>
            )}
          </div>
        )}

        <section className="platform-modules-card">
          <div className="platform-modules-head">
            <h3>Bytzo Unified Food Delivery Modules</h3>
          </div>
          <div className="modules-grid">
            {PLATFORM_MODULES.map((m) => (
              <button
                key={m.num}
                type="button"
                className={`module-chip${m.active ? ' active-module' : ''}`}
                onClick={() => navigate(m.to)}
              >
                <span className="module-num">{m.num}</span>
                <span>{m.label}</span>
              </button>
            ))}
          </div>
        </section>
      </main>

      {modalOpen && (
        <div className="modal-backdrop">
          <div className="modal-card" role="dialog" aria-modal="true">
            <h2 style={{ marginBottom: 8 }}>Order Placed Successfully!</h2>
            <p style={{ color: 'var(--bytzo-muted)', marginBottom: 18 }}>
              Your Bytzo order <strong>{trackedOrder?.id}</strong> from{' '}
              <strong>{trackedOrder?.rest}</strong> is now live and visible to the Restaurant
              Owner and Admin dashboards.
            </p>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => setModalOpen(false)}
              >
                Stay Here
              </button>
              <button
                type="button"
                className="btn-green"
                onClick={() => {
                  setModalOpen(false)
                  setMode('tracking')
                  navigate('/order-tracking')
                }}
              >
                Track Live Order →
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function useCallbackFmt(useInr) {
  return (val) => (useInr ? moneyInr(val) : moneyUsd(val))
}
