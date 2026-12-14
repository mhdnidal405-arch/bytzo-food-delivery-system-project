import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import './payment.css'

const ADDON_CATALOG = {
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

const SAVED_ADDRESSES = {
  home: '42 Lavender Park, Apt 4B, Greenview',
  office: '880 Tech Hub Plaza, Floor 5, Suite 510',
  custom: '',
}

const INITIAL_CART = [
  {
    id: 'purple-harvest-bowl',
    name: 'Purple Quinoa Harvest Bowl',
    note: 'Avocado, crispy tofu, lime herb drizzle',
    price: 14.5,
    qty: 1,
    icon: '🥣',
  },
  {
    id: 'herb-pesto-flatbread',
    name: 'Green Pesto Artisan Flatbread',
    note: 'Mozzarella, basil, roasted garlic',
    price: 12.25,
    qty: 1,
    icon: '🫓',
  },
  {
    id: 'avocado-smoothie',
    name: 'Emerald Avocado Matcha Shake',
    note: 'Oat milk • Lightly sweetened',
    price: 5.75,
    qty: 1,
    icon: '🥤',
  },
]

const TRACKER_STAGES = [
  {
    title: 'Order Placed',
    desc: 'Order received and test payment verified by Bytzo.',
    eta: '28 mins',
    headline: 'Order Received by Bytzo!',
    subline: 'Waiting for Saffron & Sprout Kitchen to confirm your items.',
    time: '2:05 PM',
  },
  {
    title: 'Confirmed by Restaurant',
    desc: 'Saffron & Sprout Kitchen accepted your order.',
    eta: '24 mins',
    headline: 'Restaurant Confirmed Your Order!',
    subline: 'Your order is queued in the kitchen and assigned a prep slot.',
    time: '2:06 PM',
  },
  {
    title: 'Preparing Your Food',
    desc: 'Chefs are freshly cooking and packing your meal.',
    eta: '16 mins',
    headline: 'Kitchen Is Preparing Your Meal',
    subline: 'Fresh ingredients are being grilled and packed in eco-containers.',
    time: '2:11 PM',
  },
  {
    title: 'Out for Delivery',
    desc: 'Maya Lin picked up your order and is heading to you.',
    eta: '7 mins',
    headline: 'Your Order Is On The Way!',
    subline: 'Maya Lin is riding via Lavender Ave with your insulated bag.',
    time: '2:22 PM',
  },
  {
    title: 'Delivered',
    desc: 'Order dropped off safely. Enjoy your Bytzo meal!',
    eta: 'Arrived',
    headline: 'Delivered — Enjoy Your Meal!',
    subline: 'Thank you for ordering with Bytzo. Rate your experience anytime.',
    time: '2:31 PM',
  },
]

function formatMoney(val) {
  return `$${val.toFixed(2)}`
}

function formatCardNumber(value) {
  const digits = value.replace(/\D/g, '').slice(0, 16)
  return digits.replace(/(.{4})/g, '$1 ').trim()
}

function BytzoLogo() {
  return (
    <span className="bytzo-logo-badge">
      <svg
        className="bytzo-logo-svg"
        viewBox="0 0 210 68"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        role="img"
        aria-label="bytzo logo"
      >
        <path
          d="M16 10C16 7.79 17.79 6 20 6C22.21 6 24 7.79 24 10V26.2C26.9 23.6 30.7 22 35 22C44.39 22 52 29.61 52 39C52 48.39 44.39 56 35 56C25.61 56 16 49.4 16 39V10Z"
          fill="#FFFFFF"
        />
        <circle cx="34.5" cy="39" r="10.2" fill="#14111D" />
        <ellipse cx="35.5" cy="39" rx="5.2" ry="3.2" fill="#7B2CBF" />
        <path d="M29.8 39L26.5 36.4V41.6L29.8 39Z" fill="#7B2CBF" />

        <rect x="61" y="21" width="4.4" height="14" rx="2.2" fill="#FFFFFF" />
        <rect x="68.3" y="21" width="4.4" height="14" rx="2.2" fill="#FFFFFF" />
        <rect x="75.6" y="21" width="4.4" height="14" rx="2.2" fill="#FFFFFF" />
        <path
          d="M61 32C61 37.8 65.2 42 70.5 42C75.8 42 80 37.8 80 32V34C80 39.2 76.2 43.3 73.2 44.5V60C73.2 61.9 71.9 63.2 70.5 63.2C69.1 63.2 67.8 61.9 67.8 60V44.5C64.8 43.3 61 39.2 61 34V32Z"
          fill="#FFFFFF"
        />

        <path
          d="M94 12C94 9.79 95.79 8 98 8C100.21 8 102 9.79 102 12V22H108C110.21 22 112 23.79 112 26C112 28.21 110.21 30 108 30H102V43.5C102 46.6 103.8 48 106.8 48H108.5C110.71 48 112.5 49.79 112.5 52C112.5 54.21 110.71 56 108.5 56H105.5C98.2 56 94 51.6 94 44.2V12Z"
          fill="#FFFFFF"
        />

        <path
          d="M121 25C121 22.79 122.79 21 125 21H145C147.8 21 149.4 24.1 147.8 26.4L132.4 48H145.5C147.71 48 149.5 49.79 149.5 52C149.5 54.21 147.71 56 145.5 56H124.5C121.6 56 120 52.8 121.7 50.5L137.1 29H125C122.79 29 121 27.21 121 25Z"
          fill="#8EE02E"
        />

        <path
          fillRule="evenodd"
          clipRule="evenodd"
          d="M174 20C163.5 20 155 28.5 155 39C155 49.5 163.5 58 174 58C184.5 58 193 49.5 193 39C193 35.8 192.2 32.8 190.8 30.2C189.2 31.3 187.1 31.3 185.5 30.1C183.7 28.7 183.4 26.1 184.7 24.2C181.7 21.6 178 20 174 20ZM174 29C168.48 29 164 33.48 164 39C164 44.52 168.48 49 174 49C179.52 49 184 44.52 184 39C184 33.48 179.52 29 174 29Z"
          fill="#7B2CBF"
        />
        <circle cx="174" cy="39" r="9" fill="#FAF6E8" />
      </svg>
    </span>
  )
}

export default function PaymentOrderPage() {
  const [signedIn, setSignedIn] = useState(true)
  const [view, setView] = useState('checkout')
  const [navQuery, setNavQuery] = useState('')
  const navRef = useRef(null)
  const indRef = useRef(null)
  const indPlacedRef = useRef(false)

  useLayoutEffect(() => {
    const nav = navRef.current
    const ind = indRef.current
    if (!nav || !ind) return
    const place = (animate) => {
      const activeEl = nav.querySelector('.nav-pill.active')
      if (!activeEl) {
        ind.style.opacity = '0'
        return
      }
      nav.classList.add('has-ind')
      ind.style.opacity = '1'
      ind.classList.toggle('ready', Boolean(animate))
      ind.style.width = `${activeEl.offsetWidth}px`
      ind.style.height = `${activeEl.offsetHeight}px`
      ind.style.transform = `translate3d(${activeEl.offsetLeft}px, ${activeEl.offsetTop}px, 0)`
    }
    place(indPlacedRef.current)
    indPlacedRef.current = true
    const onResize = () => place(false)
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [view])
  const [addressKey, setAddressKey] = useState('home')
  const [customerName, setCustomerName] = useState('Aarav Rao')
  const [customerPhone, setCustomerPhone] = useState('+1 (555) 284-9031')
  const [customerEmail, setCustomerEmail] = useState('aarav.rao@bytzo.demo')
  const [deliverySchedule, setDeliverySchedule] = useState('asap')
  const [streetAddress, setStreetAddress] = useState(SAVED_ADDRESSES.home)
  const [deliveryNotes, setDeliveryNotes] = useState(
    'Leave at the front lobby desk and call upon arrival.'
  )

  const [deliverySpeed, setDeliverySpeed] = useState('standard')
  const [deliveryFee, setDeliveryFee] = useState(2.99)
  const [paymentMethod, setPaymentMethod] = useState('card')

  const [cardHolder, setCardHolder] = useState('Aarav Rao')
  const [cardNumber, setCardNumber] = useState('4242 4242 4242 4242')
  const [cardExpiry, setCardExpiry] = useState('12/28')
  const [cardCvc, setCardCvc] = useState('424')
  const [saveCard, setSaveCard] = useState(true)
  const [testUpiId, setTestUpiId] = useState('aarav.test@bytzo')

  const [tip, setTip] = useState(2)
  const [cart, setCart] = useState(INITIAL_CART)
  const [promoInput, setPromoInput] = useState('')
  const [appliedPromo, setAppliedPromo] = useState('')
  const [promoFeedback, setPromoFeedback] = useState(null)

  const [paymentError, setPaymentError] = useState('')
  const [processingMsg, setProcessingMsg] = useState('')

  const [activeOrder, setActiveOrder] = useState({
    id: '#BTZ-84920',
    txnId: 'TXN_TEST_904812',
    methodLabel: 'Visa •••• 4242',
    paymentBadge: 'PAID (TEST MODE)',
    customer: 'Aarav Rao',
    address: SAVED_ADDRESSES.home,
    placedAt: 'Today, 2:05 PM',
    stageIndex: 1,
    total: 41.36,
    items: INITIAL_CART,
  })

  const totals = useMemo(() => {
    const subtotal = cart.reduce((sum, item) => sum + item.price * item.qty, 0)
    const serviceFee = cart.length > 0 ? 1.49 : 0
    let effectiveDelivery = cart.length > 0 ? deliveryFee : 0
    let discount = 0

    if (appliedPromo === 'BYTZO20') {
      discount = subtotal * 0.2
    } else if (appliedPromo === 'FREEDEL') {
      discount = effectiveDelivery
      effectiveDelivery = 0
    }

    const taxableBase = Math.max(0, subtotal - (appliedPromo === 'BYTZO20' ? discount : 0))
    const tax = taxableBase * 0.08
    const activeTip = cart.length > 0 ? tip : 0
    const grandTotal = Math.max(0, taxableBase + effectiveDelivery + serviceFee + tax + activeTip)

    return {
      subtotal,
      delivery: effectiveDelivery,
      serviceFee,
      tax,
      tip: activeTip,
      discount,
      grandTotal,
    }
  }, [cart, deliveryFee, appliedPromo, tip])

  const totalCount = useMemo(() => cart.reduce((sum, item) => sum + item.qty, 0), [cart])

  function updateQty(id, delta) {
    setCart((prev) =>
      prev
        .map((item) => (item.id === id ? { ...item, qty: item.qty + delta } : item))
        .filter((item) => item.qty > 0)
    )
  }

  function addAddon(addonId) {
    const addon = ADDON_CATALOG[addonId]
    if (!addon) return
    setCart((prev) => {
      const existing = prev.find((c) => c.id === addon.id)
      if (existing) {
        return prev.map((c) => (c.id === addon.id ? { ...c, qty: c.qty + 1 } : c))
      }
      return [...prev, { ...addon, qty: 1 }]
    })
  }

  function selectAddress(key) {
    setAddressKey(key)
    setStreetAddress(SAVED_ADDRESSES[key])
  }

  function selectPreset(preset) {
    setPaymentMethod('card')
    setPaymentError('')
    if (preset === 'visa') {
      setCardNumber('4242 4242 4242 4242')
      setCardExpiry('12/28')
      setCardCvc('424')
    } else if (preset === 'mastercard') {
      setCardNumber('5555 5555 5555 4444')
      setCardExpiry('09/29')
      setCardCvc('555')
    } else if (preset === 'decline') {
      setCardNumber('4000 0000 0000 0002')
      setCardExpiry('04/27')
      setCardCvc('002')
    }
  }

  function applyPromo(raw) {
    const code = raw.trim().toUpperCase()
    setPromoInput(code)
    if (code === 'BYTZO20' || code === 'FREEDEL') {
      setAppliedPromo(code)
      setPromoFeedback({
        type: 'success',
        text:
          code === 'BYTZO20'
            ? 'Code BYTZO20 applied: 20% off your food subtotal!'
            : 'Code FREEDEL applied: Free delivery unlocked!',
      })
    } else if (!code) {
      setAppliedPromo('')
      setPromoFeedback(null)
    } else {
      setAppliedPromo('')
      setPromoFeedback({
        type: 'error',
        text: `Promo code "${code}" is invalid. Try BYTZO20 or FREEDEL.`,
      })
    }
  }

  function handlePlaceOrder() {
    setPaymentError('')
    if (cart.length === 0) {
      setPaymentError('Please add at least one food item to your cart before ordering.')
      return
    }
    if (!customerName.trim() || !customerPhone.trim() || !streetAddress.trim()) {
      setPaymentError('Please complete your name, phone number, and delivery street address.')
      return
    }

    let methodLabel = 'Bytzo Test Wallet'
    let paymentBadge = 'PAID (TEST MODE)'

    if (paymentMethod === 'card') {
      const digits = cardNumber.replace(/\s+/g, '')
      if (digits.length < 12 || !cardExpiry.trim() || cardCvc.trim().length < 3) {
        setPaymentError('Please enter valid test card details (or click a Quick Fill Test Card above).')
        return
      }
      if (digits.endsWith('0002')) {
        setProcessingMsg('Testing declined card scenario (•••• 0002)...')
        setTimeout(() => {
          setProcessingMsg('')
          setPaymentError(
            'Test Card Declined (•••• 0002): Insufficient sandbox funds. Try Test Visa •••• 4242 or Wallet.'
          )
        }, 900)
        return
      }
      const last4 = digits.slice(-4)
      const brand = digits.startsWith('5') ? 'Mastercard' : 'Visa'
      methodLabel = `${brand} •••• ${last4}`
    } else if (paymentMethod === 'wallet') {
      methodLabel = `Wallet (${testUpiId.trim() || 'bytzo-wallet'})`
    } else {
      methodLabel = 'Cash on Delivery'
      paymentBadge = 'COD • PAY AT DOOR'
    }

    setProcessingMsg(
      paymentMethod === 'cod'
        ? 'Sending order directly to Saffron & Sprout Kitchen...'
        : 'Authorizing with Bytzo Test Payment Gateway...'
    )

    setTimeout(() => {
      setProcessingMsg('')
      const orderNum = Math.floor(10000 + Math.random() * 89999)
      const txnNum = Math.floor(100000 + Math.random() * 899999)
      const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })

      setActiveOrder({
        id: `#BTZ-${orderNum}`,
        txnId: paymentMethod === 'cod' ? `COD_${txnNum}` : `TXN_TEST_${txnNum}`,
        methodLabel,
        paymentBadge,
        customer: customerName.trim(),
        address: streetAddress.trim(),
        placedAt: `Today, ${nowTime}`,
        stageIndex: 1,
        total: totals.grandTotal,
        items: cart.map((item) => ({ ...item })),
      })
      setView('tracking')
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }, 1000)
  }

  function toggleAccount() {
    setSignedIn((prev) => {
      const next = !prev
      if (next) {
        setCustomerName('Aarav Rao')
        setCustomerEmail('aarav.rao@bytzo.demo')
      } else {
        setCustomerName('')
        setCustomerEmail('')
      }
      return next
    })
  }

  function notifyPortal(name) {
    window.alert(
      `Bytzo "${name}" is part of the 9-module platform plan.\nYou are currently viewing Module 4–7: Cart, Online Ordering, Test Payment, and Order Tracking.`
    )
  }

  const currentStage = TRACKER_STAGES[activeOrder.stageIndex]

  return (
    <>
      <header className="bytzo-header">
        <div className="bytzo-header-inner">
          <div className="bytzo-header-bar">
            <div className="bytzo-brand-group">
              <a href="#top" className="bytzo-brand" aria-label="bytzo home">
                <BytzoLogo />
              </a>
              <div className="test-mode-pill" title="Simulated payment gateway for safe testing">
                <span className="pulse-dot" />
                TEST MODE
              </div>
            </div>

            <nav className="bytzo-nav" ref={navRef} aria-label="Platform sections">
              <span className="nav-ind" ref={indRef} aria-hidden="true" />
              <button type="button" className="nav-pill" onClick={() => notifyPortal('Restaurants')}>
                Restaurants
              </button>
              <button type="button" className="nav-pill" onClick={() => notifyPortal('Categories')}>
                Categories
              </button>
              <button
                type="button"
                className={`nav-pill ${view === 'checkout' ? 'active' : ''}`}
                onClick={() => setView('checkout')}
              >
                Order &amp; Payment
              </button>
              <button
                type="button"
                className={`nav-pill ${view === 'tracking' ? 'active' : ''}`}
                onClick={() => setView('tracking')}
              >
                Order Tracking
              </button>
              <button type="button" className="nav-pill" onClick={() => notifyPortal('My Orders')}>
                My Orders
              </button>
            </nav>
          </div>

          <div className="header-actions">
            <button
              type="button"
              className="customer-chip"
              onClick={toggleAccount}
              title="Switch customer account state"
            >
              <span className="customer-avatar">{signedIn ? 'AR' : 'G'}</span>
              <span>{signedIn ? 'Aarav (Signed in)' : 'Sign in / Register'}</span>
            </button>

            <form
              className="header-search"
              role="search"
              onSubmit={(e) => {
                e.preventDefault()
                if (!navQuery.trim()) return
                notifyPortal(`Search for "${navQuery.trim()}"`)
              }}
            >
              <svg
                className="header-search-icon"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <circle cx="11" cy="11" r="7" />
                <path d="M21 21l-4.35-4.35" />
              </svg>
              <input
                type="search"
                className="header-search-input"
                value={navQuery}
                onChange={(e) => setNavQuery(e.target.value)}
                placeholder="Search restaurants or dishes..."
                aria-label="Search restaurants or dishes"
              />
              <button type="submit" className="header-search-btn">
                Search
              </button>
            </form>

            <button
              type="button"
              className="header-cart-btn"
              onClick={() => setView('checkout')}
              title="Jump to shopping cart"
            >
              <span>Cart</span>
              <span className="header-cart-count">{totalCount}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="bytzo-main">
        <section className="hero-banner">
          <div className="hero-banner-text">
            <h1>Complete Your Bytzo Order</h1>
            <p>
              Review your cart, customize delivery details, pay safely in Test Mode, and track your
              order live.
            </p>
          </div>
          <div className="hero-mode-switch" role="tablist" aria-label="Order view switch">
            <button
              type="button"
              className={`mode-tab-btn ${view === 'checkout' ? 'active' : ''}`}
              onClick={() => setView('checkout')}
            >
              Checkout &amp; Payment
            </button>
            <button
              type="button"
              className={`mode-tab-btn ${view === 'tracking' ? 'active' : ''}`}
              onClick={() => setView('tracking')}
            >
              Live Order Tracking
            </button>
          </div>
        </section>

        <section className="checkout-stepper" aria-label="Checkout progress">
          <div className="step-card completed">
            <span className="step-num">✓</span>
            <div className="step-info">
              <strong>1. Shopping Cart</strong>
              <span>
                {totalCount} {totalCount === 1 ? 'item' : 'items'} selected
              </span>
            </div>
          </div>
          <div className={`step-card ${view === 'tracking' ? 'completed' : 'active'}`}>
            <span className="step-num">{view === 'tracking' ? '✓' : '2'}</span>
            <div className="step-info">
              <strong>2. Online Ordering</strong>
              <span>Customer &amp; delivery</span>
            </div>
          </div>
          <div className={`step-card ${view === 'tracking' ? 'completed' : 'active'}`}>
            <span className="step-num">{view === 'tracking' ? '✓' : '3'}</span>
            <div className="step-info">
              <strong>3. Test Payment</strong>
              <span>Card, Wallet or COD</span>
            </div>
          </div>
          <div className={`step-card ${view === 'tracking' ? 'active' : ''}`}>
            <span className="step-num">4</span>
            <div className="step-info">
              <strong>4. Order Tracking</strong>
              <span>{view === 'tracking' ? currentStage.title : 'Awaiting order'}</span>
            </div>
          </div>
        </section>

        {view === 'checkout' ? (
          <section className="checkout-grid">
            <div>
              <div className="card">
                <div className="card-header">
                  <div className="card-title-group">
                    <span className="card-icon">📍</span>
                    <div>
                      <h2 className="card-title">Customer &amp; Delivery Details</h2>
                      <p className="card-subtitle">
                        Module 1 &amp; 5 — Account verification and online ordering
                      </p>
                    </div>
                  </div>
                  <span className="badge-green">
                    {signedIn ? 'Verified Customer' : 'Guest Mode'}
                  </span>
                </div>

                <div className="option-grid">
                  <button
                    type="button"
                    className={`select-tile ${addressKey === 'home' ? 'selected' : ''}`}
                    onClick={() => selectAddress('home')}
                  >
                    <div className="select-tile-top">
                      <strong>🏠 Home</strong>
                      <span className="tile-price">Default</span>
                    </div>
                    <span>42 Lavender Park, Apt 4B, Greenview</span>
                  </button>
                  <button
                    type="button"
                    className={`select-tile ${addressKey === 'office' ? 'selected' : ''}`}
                    onClick={() => selectAddress('office')}
                  >
                    <div className="select-tile-top">
                      <strong>💼 Office</strong>
                    </div>
                    <span>880 Tech Hub Plaza, Floor 5</span>
                  </button>
                  <button
                    type="button"
                    className={`select-tile ${addressKey === 'custom' ? 'selected' : ''}`}
                    onClick={() => selectAddress('custom')}
                  >
                    <div className="select-tile-top">
                      <strong>✏️ Custom</strong>
                    </div>
                    <span>Enter a different delivery address</span>
                  </button>
                </div>

                <div className="form-grid">
                  <div className="form-field">
                    <label className="form-label" htmlFor="customerName">
                      Full Name
                    </label>
                    <input
                      className="form-input"
                      id="customerName"
                      type="text"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                    />
                  </div>
                  <div className="form-field">
                    <label className="form-label" htmlFor="customerPhone">
                      Phone Number
                    </label>
                    <input
                      className="form-input"
                      id="customerPhone"
                      type="tel"
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                    />
                  </div>
                  <div className="form-field">
                    <label className="form-label" htmlFor="customerEmail">
                      Receipt Email
                    </label>
                    <input
                      className="form-input"
                      id="customerEmail"
                      type="email"
                      value={customerEmail}
                      onChange={(e) => setCustomerEmail(e.target.value)}
                    />
                  </div>
                  <div className="form-field">
                    <label className="form-label" htmlFor="deliverySchedule">
                      Delivery Window
                    </label>
                    <select
                      className="form-select"
                      id="deliverySchedule"
                      value={deliverySchedule}
                      onChange={(e) => setDeliverySchedule(e.target.value)}
                    >
                      <option value="asap">ASAP (25–35 mins)</option>
                      <option value="slot1">Today, 6:30 PM – 7:00 PM</option>
                      <option value="slot2">Today, 7:30 PM – 8:00 PM</option>
                    </select>
                  </div>
                  <div className="form-field full">
                    <label className="form-label" htmlFor="streetAddress">
                      Delivery Street Address
                    </label>
                    <input
                      className="form-input"
                      id="streetAddress"
                      type="text"
                      value={streetAddress}
                      onChange={(e) => setStreetAddress(e.target.value)}
                    />
                  </div>
                  <div className="form-field full">
                    <label className="form-label" htmlFor="deliveryNotes">
                      Delivery &amp; Kitchen Instructions
                    </label>
                    <textarea
                      className="form-textarea"
                      id="deliveryNotes"
                      value={deliveryNotes}
                      onChange={(e) => setDeliveryNotes(e.target.value)}
                    />
                  </div>
                </div>

                <div style={{ marginTop: 16 }}>
                  <div className="form-label" style={{ marginBottom: 8 }}>
                    Delivery Speed
                  </div>
                  <div className="option-grid">
                    <button
                      type="button"
                      className={`select-tile ${deliverySpeed === 'standard' ? 'selected' : ''}`}
                      onClick={() => {
                        setDeliverySpeed('standard')
                        setDeliveryFee(2.99)
                      }}
                    >
                      <div className="select-tile-top">
                        <strong>Standard</strong>
                        <span className="tile-price">$2.99</span>
                      </div>
                      <span>25–35 mins • Direct route</span>
                    </button>
                    <button
                      type="button"
                      className={`select-tile ${deliverySpeed === 'priority' ? 'selected' : ''}`}
                      onClick={() => {
                        setDeliverySpeed('priority')
                        setDeliveryFee(4.99)
                      }}
                    >
                      <div className="select-tile-top">
                        <strong>⚡ Priority</strong>
                        <span className="tile-price">$4.99</span>
                      </div>
                      <span>15–20 mins • Express rider</span>
                    </button>
                    <button
                      type="button"
                      className={`select-tile ${deliverySpeed === 'pickup' ? 'selected' : ''}`}
                      onClick={() => {
                        setDeliverySpeed('pickup')
                        setDeliveryFee(0)
                      }}
                    >
                      <div className="select-tile-top">
                        <strong>🛍️ Self Pickup</strong>
                        <span className="tile-price">Free</span>
                      </div>
                      <span>Ready in 15 mins at counter</span>
                    </button>
                  </div>
                </div>
              </div>

              <div className="card">
                <div className="card-header">
                  <div className="card-title-group">
                    <span className="card-icon green">💳</span>
                    <div>
                      <h2 className="card-title">Payment Integration (Test Mode)</h2>
                      <p className="card-subtitle">
                        Module 7 — Simulated sandbox gateway (no real charges)
                      </p>
                    </div>
                  </div>
                  <span className="badge-soft">SSL Sandbox</span>
                </div>

                <div className="test-sandbox-notice">
                  <div className="test-sandbox-top">
                    <div>
                      <strong>🧪 Test Mode Active — Quick Fill Test Cards</strong>
                      <p>
                        Select a scenario below to test instant approval or a declined card error.
                      </p>
                    </div>
                  </div>
                  <div className="test-preset-row">
                    <button type="button" className="preset-btn" onClick={() => selectPreset('visa')}>
                      ✓ Test Visa •••• 4242 (Success)
                    </button>
                    <button
                      type="button"
                      className="preset-btn"
                      onClick={() => selectPreset('mastercard')}
                    >
                      ✓ Test Mastercard •••• 5555 (Success)
                    </button>
                    <button
                      type="button"
                      className="preset-btn decline"
                      onClick={() => selectPreset('decline')}
                    >
                      ✕ Test Declined •••• 0002 (Fail)
                    </button>
                  </div>
                </div>

                <div className="payment-tabs" role="tablist">
                  <button
                    type="button"
                    className={`payment-tab ${paymentMethod === 'card' ? 'active' : ''}`}
                    onClick={() => {
                      setPaymentMethod('card')
                      setPaymentError('')
                    }}
                  >
                    <span className="payment-tab-title">💳 Test Card</span>
                    <span className="payment-tab-sub">Visa / Mastercard</span>
                  </button>
                  <button
                    type="button"
                    className={`payment-tab ${paymentMethod === 'wallet' ? 'active' : ''}`}
                    onClick={() => {
                      setPaymentMethod('wallet')
                      setPaymentError('')
                    }}
                  >
                    <span className="payment-tab-title">⚡ Bytzo Wallet / UPI</span>
                    <span className="payment-tab-sub">Instant Test Credit</span>
                  </button>
                  <button
                    type="button"
                    className={`payment-tab ${paymentMethod === 'cod' ? 'active' : ''}`}
                    onClick={() => {
                      setPaymentMethod('cod')
                      setPaymentError('')
                    }}
                  >
                    <span className="payment-tab-title">💵 Cash on Delivery</span>
                    <span className="payment-tab-sub">Pay at doorstep</span>
                  </button>
                </div>

                {paymentMethod === 'card' && (
                  <div className="payment-panel">
                    <div className="form-grid">
                      <div className="form-field full">
                        <label className="form-label" htmlFor="cardHolder">
                          Cardholder Name
                        </label>
                        <input
                          className="form-input"
                          id="cardHolder"
                          type="text"
                          value={cardHolder}
                          onChange={(e) => setCardHolder(e.target.value)}
                        />
                      </div>
                      <div className="form-field full">
                        <label className="form-label" htmlFor="cardNumber">
                          Test Card Number
                        </label>
                        <input
                          className="form-input"
                          id="cardNumber"
                          type="text"
                          maxLength={19}
                          value={cardNumber}
                          onChange={(e) => setCardNumber(formatCardNumber(e.target.value))}
                        />
                      </div>
                      <div className="form-field">
                        <label className="form-label" htmlFor="cardExpiry">
                          Expiry (MM/YY)
                        </label>
                        <input
                          className="form-input"
                          id="cardExpiry"
                          type="text"
                          maxLength={5}
                          value={cardExpiry}
                          onChange={(e) => setCardExpiry(e.target.value)}
                        />
                      </div>
                      <div className="form-field">
                        <label className="form-label" htmlFor="cardCvc">
                          Security Code (CVC)
                        </label>
                        <input
                          className="form-input"
                          id="cardCvc"
                          type="password"
                          maxLength={4}
                          value={cardCvc}
                          onChange={(e) => setCardCvc(e.target.value)}
                        />
                      </div>
                    </div>
                    <label className="checkbox-row">
                      <input
                        type="checkbox"
                        checked={saveCard}
                        onChange={(e) => setSaveCard(e.target.checked)}
                      />
                      Save this test card to my Bytzo customer profile
                    </label>
                  </div>
                )}

                {paymentMethod === 'wallet' && (
                  <div className="payment-panel">
                    <div className="wallet-box">
                      <div>
                        <strong style={{ display: 'block', fontSize: 14 }}>
                          Bytzo Test Wallet Balance
                        </strong>
                        <span style={{ fontSize: 12.5, color: 'var(--bytzo-muted)' }}>
                          Available sandbox credits for instant checkout
                        </span>
                      </div>
                      <div className="wallet-balance">$120.00</div>
                    </div>
                    <div className="form-field">
                      <label className="form-label" htmlFor="testUpiId">
                        Test UPI / Handle (Optional)
                      </label>
                      <input
                        className="form-input"
                        id="testUpiId"
                        type="text"
                        value={testUpiId}
                        onChange={(e) => setTestUpiId(e.target.value)}
                      />
                    </div>
                  </div>
                )}

                {paymentMethod === 'cod' && (
                  <div className="payment-panel">
                    <strong style={{ display: 'block', marginBottom: 6, fontSize: 14.5 }}>
                      Pay Cash or Card at Your Doorstep
                    </strong>
                    <p style={{ margin: 0, fontSize: 13.5, color: 'var(--bytzo-muted)', lineHeight: 1.5 }}>
                      Your order will be sent straight to the restaurant kitchen. Please keep exact
                      change ready or ask the rider for contactless QR payment upon delivery.
                    </p>
                  </div>
                )}

                <div className="tip-section">
                  <div className="tip-header">
                    <strong>💚 Tip Your Delivery Partner</strong>
                    <span>100% goes to your rider</span>
                  </div>
                  <div className="tip-pills">
                    {[0, 2, 4, 6].map((amount) => (
                      <button
                        key={amount}
                        type="button"
                        className={`tip-pill ${tip === amount ? 'active' : ''}`}
                        onClick={() => setTip(amount)}
                      >
                        {amount === 0 ? '$0' : `$${amount.toFixed(2)}`}
                      </button>
                    ))}
                  </div>
                </div>

                {paymentError && (
                  <div className="alert-box error" role="alert">
                    <span>{paymentError}</span>
                    <button type="button" className="preset-btn" onClick={() => setPaymentError('')}>
                      Dismiss
                    </button>
                  </div>
                )}
              </div>
            </div>

            <aside className="summary-sticky">
              <div className="card">
                <div className="card-header">
                  <div className="card-title-group">
                    <span className="card-icon">🛒</span>
                    <div>
                      <h2 className="card-title">Order Summary</h2>
                      <p className="card-subtitle">Module 4 — Shopping Cart</p>
                    </div>
                  </div>
                  <span className="badge-soft">
                    {totalCount} {totalCount === 1 ? 'item' : 'items'}
                  </span>
                </div>

                <div className="restaurant-summary-bar">
                  <div className="restaurant-meta">
                    <span className="restaurant-emblem">🥗</span>
                    <div>
                      <strong>Saffron &amp; Sprout Kitchen</strong>
                      <span>★ 4.9 • 25–35 min • Healthy Bowls &amp; Grill</span>
                    </div>
                  </div>
                  <span className="badge-green">Open</span>
                </div>

                <div className="cart-list">
                  {cart.length === 0 ? (
                    <div className="alert-box error" style={{ marginTop: 0 }}>
                      <span>Your cart is empty. Add an item below to place an order.</span>
                    </div>
                  ) : (
                    cart.map((item) => (
                      <div className="cart-item" key={item.id}>
                        <div className="cart-item-left">
                          <span className="cart-item-icon">{item.icon}</span>
                          <div className="cart-item-info">
                            <strong>{item.name}</strong>
                            <span>{item.note}</span>
                          </div>
                        </div>
                        <div className="cart-item-right">
                          <div className="qty-control">
                            <button
                              type="button"
                              className="qty-btn"
                              onClick={() => updateQty(item.id, -1)}
                              aria-label="Decrease quantity"
                            >
                              −
                            </button>
                            <span className="qty-value">{item.qty}</span>
                            <button
                              type="button"
                              className="qty-btn"
                              onClick={() => updateQty(item.id, 1)}
                              aria-label="Increase quantity"
                            >
                              +
                            </button>
                          </div>
                          <span className="cart-item-price">{formatMoney(item.price * item.qty)}</span>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                <div className="addon-strip">
                  <div className="addon-strip-title">⚡ Quick Add-ons (Test Cart Editing)</div>
                  <div className="addon-buttons">
                    <button type="button" className="addon-btn" onClick={() => addAddon('mint-lemonade')}>
                      + Mint Lime Fizz ($3.50)
                    </button>
                    <button type="button" className="addon-btn" onClick={() => addAddon('truffle-fries')}>
                      + Herb Garlic Fries ($4.75)
                    </button>
                    <button type="button" className="addon-btn" onClick={() => addAddon('matcha-cookie')}>
                      + Matcha Cookie ($2.95)
                    </button>
                  </div>
                </div>

                <div className="promo-row">
                  <input
                    className="form-input"
                    type="text"
                    placeholder="Promo code (try BYTZO20)"
                    value={promoInput}
                    onChange={(e) => setPromoInput(e.target.value)}
                  />
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => applyPromo(promoInput)}
                  >
                    Apply
                  </button>
                </div>
                <div className="promo-chips">
                  <button type="button" className="promo-chip" onClick={() => applyPromo('BYTZO20')}>
                    Use BYTZO20 (20% off)
                  </button>
                  <button type="button" className="promo-chip" onClick={() => applyPromo('FREEDEL')}>
                    Use FREEDEL (Free delivery)
                  </button>
                </div>
                {promoFeedback && (
                  <div
                    className={`alert-box ${promoFeedback.type}`}
                    style={{ marginTop: 0, marginBottom: 14 }}
                  >
                    <span>{promoFeedback.text}</span>
                  </div>
                )}

                <div className="totals-list">
                  <div className="total-line">
                    <span>Subtotal</span>
                    <span>{formatMoney(totals.subtotal)}</span>
                  </div>
                  <div className="total-line">
                    <span>Delivery Fee</span>
                    <span>{totals.delivery === 0 ? 'Free' : formatMoney(totals.delivery)}</span>
                  </div>
                  <div className="total-line">
                    <span>Platform &amp; Service Fee</span>
                    <span>{formatMoney(totals.serviceFee)}</span>
                  </div>
                  <div className="total-line">
                    <span>Estimated Tax (8%)</span>
                    <span>{formatMoney(totals.tax)}</span>
                  </div>
                  <div className="total-line">
                    <span>Courier Tip</span>
                    <span>{formatMoney(totals.tip)}</span>
                  </div>
                  {totals.discount > 0 && (
                    <div className="total-line discount">
                      <span>Promo Discount</span>
                      <span>-{formatMoney(totals.discount)}</span>
                    </div>
                  )}
                  <div className="total-line grand">
                    <span>Total (Test Mode)</span>
                    <span>{formatMoney(totals.grandTotal)}</span>
                  </div>
                </div>

                <button
                  type="button"
                  className="btn-pay-primary"
                  disabled={cart.length === 0}
                  onClick={handlePlaceOrder}
                >
                  <span>
                    {paymentMethod === 'cod'
                      ? `Place COD Order (${formatMoney(totals.grandTotal)})`
                      : `Pay ${formatMoney(totals.grandTotal)} & Place Order`}
                  </span>
                </button>
                <p className="secure-footnote">
                  🔒 Encrypted Test Mode Checkout • Instant simulated confirmation &amp; live tracking
                </p>
              </div>
            </aside>
          </section>
        ) : (
          <section className="tracking-layout">
            <div>
              <div className="order-status-hero">
                <div>
                  <div className="order-id-pill">
                    <span>ORDER</span>
                    <span>{activeOrder.id}</span>
                    <span>•</span>
                    <span>{activeOrder.paymentBadge}</span>
                  </div>
                  <h2>{currentStage.headline}</h2>
                  <p>{currentStage.subline}</p>
                </div>
                <div className="eta-box">
                  <span>Estimated Arrival</span>
                  <strong>{currentStage.eta}</strong>
                </div>
              </div>

              <div className="card">
                <div className="card-header">
                  <div className="card-title-group">
                    <span className="card-icon green">🛵</span>
                    <div>
                      <h2 className="card-title">Live Order Tracking</h2>
                      <p className="card-subtitle">
                        Module 6 — Real-time kitchen &amp; courier milestones
                      </p>
                    </div>
                  </div>
                  <span className="badge-green">
                    Stage {activeOrder.stageIndex + 1} of {TRACKER_STAGES.length}
                  </span>
                </div>

                <div className="tracker-steps">
                  {TRACKER_STAGES.map((st, idx) => {
                    const isDone = idx < activeOrder.stageIndex
                    const isLastDone =
                      idx === activeOrder.stageIndex &&
                      activeOrder.stageIndex === TRACKER_STAGES.length - 1
                    const isCurrent = idx === activeOrder.stageIndex && !isLastDone
                    const stepClass = `tracker-step ${isDone || isLastDone ? 'done' : ''} ${
                      isCurrent ? 'current' : ''
                    }`
                    const dotContent = isDone || isLastDone ? '✓' : isCurrent ? '●' : idx + 1

                    return (
                      <div className={stepClass} key={st.title}>
                        <span className="tracker-dot">{dotContent}</span>
                        <div className="tracker-content">
                          <strong>{st.title}</strong>
                          <span>{st.desc}</span>
                        </div>
                        <span className="tracker-time">
                          {idx <= activeOrder.stageIndex ? st.time : 'Pending'}
                        </span>
                      </div>
                    )
                  })}
                </div>

                {activeOrder.stageIndex >= 2 && (
                  <div className="courier-card">
                    <div className="courier-info">
                      <span className="courier-avatar">🚴</span>
                      <div>
                        <strong style={{ display: 'block', fontSize: 14.5 }}>
                          Maya Lin • Bytzo Pro Courier
                        </strong>
                        <span style={{ fontSize: 12.5, color: 'var(--bytzo-muted)' }}>
                          ★ 4.96 • Electric Bike • Insulated Purple Thermal Bag
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      className="btn-secondary"
                      onClick={() =>
                        window.alert(
                          'Demo Message Sent to Rider Maya Lin: "Hi Maya, please ring the lobby bell on arrival!"'
                        )
                      }
                    >
                      Message Rider
                    </button>
                  </div>
                )}

                <div className="tracker-controls">
                  <button
                    type="button"
                    className="btn-green"
                    disabled={activeOrder.stageIndex >= TRACKER_STAGES.length - 1}
                    onClick={() =>
                      setActiveOrder((prev) => ({
                        ...prev,
                        stageIndex: Math.min(TRACKER_STAGES.length - 1, prev.stageIndex + 1),
                      }))
                    }
                  >
                    {activeOrder.stageIndex >= TRACKER_STAGES.length - 1
                      ? '✓ Order Delivered'
                      : '▶ Simulate Next Order Stage'}
                  </button>
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => setView('checkout')}
                  >
                    ← Place Another Test Order
                  </button>
                </div>
              </div>
            </div>

            <aside>
              <div className="card">
                <div className="card-header">
                  <div className="card-title-group">
                    <span className="card-icon">🧾</span>
                    <div>
                      <h2 className="card-title">Test Payment Receipt</h2>
                      <p className="card-subtitle">Verified sandbox transaction record</p>
                    </div>
                  </div>
                </div>

                <div className="receipt-meta-grid">
                  <div className="receipt-meta-item">
                    <span>Transaction ID</span>
                    <strong>{activeOrder.txnId}</strong>
                  </div>
                  <div className="receipt-meta-item">
                    <span>Payment Method</span>
                    <strong>{activeOrder.methodLabel}</strong>
                  </div>
                  <div className="receipt-meta-item">
                    <span>Customer</span>
                    <strong>{activeOrder.customer}</strong>
                  </div>
                  <div className="receipt-meta-item">
                    <span>Placed At</span>
                    <strong>{activeOrder.placedAt}</strong>
                  </div>
                </div>

                <div style={{ marginBottom: 14 }}>
                  <div className="form-label" style={{ marginBottom: 6 }}>
                    Delivering To
                  </div>
                  <div
                    style={{
                      fontSize: 13.5,
                      color: 'var(--bytzo-muted)',
                      background: '#faf8ff',
                      border: '1px solid var(--bytzo-border)',
                      borderRadius: 10,
                      padding: '10px 12px',
                    }}
                  >
                    {activeOrder.address}
                  </div>
                </div>

                <div className="totals-list">
                  {activeOrder.items.map((item) => (
                    <div className="total-line" key={item.id}>
                      <span>
                        {item.qty} × {item.name}
                      </span>
                      <span>{formatMoney(item.price * item.qty)}</span>
                    </div>
                  ))}
                </div>

                <div className="totals-list" style={{ marginBottom: 0 }}>
                  <div className="total-line grand">
                    <span>Amount Charged (Test)</span>
                    <span>{formatMoney(activeOrder.total)}</span>
                  </div>
                </div>
              </div>
            </aside>
          </section>
        )}

        <section className="platform-modules-card" aria-label="Bytzo platform modules">
          <div className="platform-modules-head">
            <h3>Bytzo Website Modules</h3>
            <span className="badge-soft">Purple • White • Light Green Theme</span>
          </div>
          <div className="modules-grid">
            <div className="module-chip">
              <span className="module-num">1</span> Customer Registration &amp; Login
            </div>
            <div className="module-chip">
              <span className="module-num">2</span> Restaurant Listings
            </div>
            <div className="module-chip">
              <span className="module-num">3</span> Food Categories &amp; Search
            </div>
            <div className="module-chip active-module">
              <span className="module-num">4</span> Shopping Cart (Active)
            </div>
            <div className="module-chip active-module">
              <span className="module-num">5</span> Online Ordering (Active)
            </div>
            <div className="module-chip active-module">
              <span className="module-num">6</span> Order Tracking (Active)
            </div>
            <div className="module-chip active-module">
              <span className="module-num">7</span> Payment (Test Mode)
            </div>
            <div className="module-chip">
              <span className="module-num">8</span> Restaurant Owner Dashboard
            </div>
            <div className="module-chip">
              <span className="module-num">9</span> Admin Dashboard
            </div>
          </div>
        </section>
      </main>

      {processingMsg && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card">
            <div className="spinner" />
            <h2 style={{ margin: '0 0 8px', fontSize: 20 }}>Authorizing Test Payment...</h2>
            <p style={{ margin: 0, fontSize: 14, color: 'var(--bytzo-muted)' }}>{processingMsg}</p>
          </div>
        </div>
      )}
    </>
  )
}
